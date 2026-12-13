import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Secrets (set with `supabase secrets set NAME=value`, see README):
//   RESEND_API_KEY, RESEND_FROM          email alerts (RESEND_FROM must be
//                                        on a domain verified in Resend)
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER   SMS alerts
//   APP_URL                              e.g. https://redthread.example.org,
//                                        used for links in SMS and email
//   BROADCAST_LIMIT_PER_HOUR             optional, default 10
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
const TWILIO_PHONE_NUMBER = Deno.env.get("TWILIO_PHONE_NUMBER");
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "RedThread <alerts@donornetwork.org>";
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");

// How many broadcasts one admin may send per hour. Default 10.
// To change it: supabase secrets set BROADCAST_LIMIT_PER_HOUR=20
const BROADCAST_LIMIT_PER_HOUR = (() => {
  const n = parseInt(Deno.env.get("BROADCAST_LIMIT_PER_HOUR") ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 10;
})();

// Browsers call this function from the Vercel site, so every response
// (including errors and the OPTIONS preflight) carries CORS headers.
// Auth is a bearer token, not cookies, so a wildcard origin is safe.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "Retry-After",
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders },
  });
}

function describeWait(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1 ? "about a minute" : `${minutes} minutes`;
}

function escapeHtml(s: string) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Only signed-in admins may broadcast. The Supabase gateway only
    //    checks that *some* valid JWT was sent (the public anon key
    //    passes), so check the user and their role here.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Not signed in" }, 401);

    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Not signed in" }, 401);

    const { data: caller, error: callerErr } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .single();
    if (callerErr || caller?.role !== "admin") {
      return json({ error: "Only admins can broadcast alerts" }, 403);
    }

    // 2. Validate input and fetch the request
    let requestId: unknown;
    try {
      ({ requestId } = await req.json());
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }
    if (typeof requestId !== "string" || !requestId) {
      return json({ error: "requestId is required" }, 400);
    }

    const { data: request, error: reqErr } = await supabase
      .from("blood_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (reqErr) throw reqErr;
    if (!request) return json({ error: "Request not found" }, 404);
    if (request.status !== "open") {
      return json({ error: `Request is ${request.status}; only open requests can be broadcast` }, 409);
    }

    // 3. Rate limit: at most BROADCAST_LIMIT_PER_HOUR broadcasts per
    //    admin per hour. The count lives in the database
    //    (broadcast_log), so it holds across function invocations.
    const { data: slot, error: slotErr } = await supabase.rpc("claim_broadcast_slot", {
      p_admin_id: userData.user.id,
      p_request_id: requestId,
      p_limit: BROADCAST_LIMIT_PER_HOUR,
    });
    if (slotErr) throw slotErr;
    if (!slot?.allowed) {
      const wait = Number(slot?.retry_after_seconds) || 60;
      return json(
        {
          error: `You've reached the limit of ${BROADCAST_LIMIT_PER_HOUR} alert broadcasts per hour. Try again in ${describeWait(wait)}.`,
          code: "rate_limited",
          retryAfterSeconds: wait,
        },
        429,
        { "Retry-After": String(wait) }
      );
    }

    // 4. Fetch eligible donors using the spatial function
    const { data: donors, error: donorErr } = await supabase.rpc(
      "get_eligible_donors_for_request",
      { p_request_id: requestId }
    );
    if (donorErr) throw donorErr;
    const eligible: any[] = donors ?? [];

    // 5. In-app notifications, at most one per donor per request.
    //    The unique index on notifications(user_id, request_id) plus
    //    ignoreDuplicates (ON CONFLICT DO NOTHING) means .select() only
    //    returns rows inserted by THIS call. Those donors, and only
    //    those, get SMS/email below, so pressing Broadcast twice (or two
    //    admins at once) never alerts the same donor twice.
    let newlyNotified = new Set<string>();
    if (eligible.length > 0) {
      const rows = eligible.map((d) => ({
        user_id: d.donor_id,
        request_id: requestId,
        message: `${request.urgency === "urgent" ? "Urgent: " : ""}${request.blood_group} blood needed at ${request.hospital_name}, ${d.distance_km} km from you.`,
      }));
      const { data: inserted, error: insErr } = await supabase
        .from("notifications")
        .upsert(rows, { onConflict: "user_id,request_id", ignoreDuplicates: true })
        .select("user_id");
      if (insErr) throw insErr;
      newlyNotified = new Set((inserted ?? []).map((r: any) => r.user_id));
    }
    const toAlert = eligible.filter((d) => newlyNotified.has(d.donor_id));

    // 6. Send Email / SMS ONLY if urgency is URGENT, only to new donors.
    //    A failed send is logged and counted but doesn't stop the rest.
    let failedSends = 0;
    const link = APP_URL ? `${APP_URL}/requests/${requestId}` : "";
    if (request.urgency === "urgent") {
      const hospital = escapeHtml(request.hospital_name);
      const group = escapeHtml(request.blood_group);
      for (const donor of toAlert) {
        // Send SMS via Twilio
        if (TWILIO_ACCOUNT_SID && donor.phone) {
          try {
            const res = await fetch(
              `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
              {
                method: "POST",
                headers: {
                  Authorization: `Basic ${btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)}`,
                  "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                  To: donor.phone,
                  From: TWILIO_PHONE_NUMBER!,
                  Body: `RedThread URGENT: ${request.blood_group} blood needed at ${request.hospital_name} (${donor.distance_km} km). Pledge: ${link || "open the app"}`,
                }),
              }
            );
            if (!res.ok) throw new Error(`Twilio ${res.status}: ${await res.text()}`);
          } catch (e) {
            failedSends++;
            console.error("SMS failed", donor.donor_id, e);
          }
        }

        // Send Email via Resend
        if (RESEND_API_KEY && donor.email) {
          try {
            const res = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: RESEND_FROM,
                to: donor.email,
                subject: `URGENT: Blood Donation Needed (${request.blood_group})`,
                html: `<p>A patient urgently needs <strong>${group}</strong> blood at <strong>${hospital}</strong>.</p><p>You are ${donor.distance_km} km away.</p>${link ? `<p><a href="${escapeHtml(link)}">Pledge to donate</a></p>` : "<p>Open RedThread to pledge.</p>"}`,
              }),
            });
            if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
          } catch (e) {
            failedSends++;
            console.error("Email failed", donor.donor_id, e);
          }
        }
      }
    }

    return json({
      success: true,
      notifiedCount: toAlert.length,
      alreadyNotifiedCount: eligible.length - toAlert.length,
      failedSends,
      broadcastsUsed: slot.used,
      broadcastLimit: slot.limit,
    });
  } catch (err: any) {
    console.error("dispatch-broadcast failed", err);
    return json({ error: err?.message ?? "Unexpected error" }, 500);
  }
});

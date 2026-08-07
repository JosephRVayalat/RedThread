import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ==============================================================
// TODO (YOU): after `supabase functions deploy dispatch-broadcast`,
// set these secrets so the function can actually send mail/SMS:
//   supabase secrets set RESEND_API_KEY=... 
//   supabase secrets set TWILIO_ACCOUNT_SID=... TWILIO_AUTH_TOKEN=... TWILIO_PHONE_NUMBER=...
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically
// by the Supabase platform — you don't set those yourself.
// Also update the `from` email below to a domain you've verified in Resend.
// ==============================================================
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
const TWILIO_PHONE_NUMBER = Deno.env.get("TWILIO_PHONE_NUMBER");

serve(async (req) => {
  try {
    const { requestId } = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Fetch Request Details
    const { data: request, error: reqErr } = await supabase
      .from("blood_requests")
      .select("*")
      .eq("id", requestId)
      .single();

    if (reqErr || !request) throw new Error("Request not found");

    // 2. Fetch Eligible Donors using Spatial Function
    const { data: donors, error: donorErr } = await supabase.rpc(
      "get_eligible_donors_for_request",
      { p_request_id: requestId }
    );

    if (donorErr) throw donorErr;

    // 3. Dispatch In-App Notifications
    const notifications = donors.map((d: any) => ({
      user_id: d.donor_id,
      request_id: requestId,
      message: `URGENT BLOOD NEEDED: ${request.blood_group} required at ${request.hospital_name} (${d.distance_km} km away).`,
    }));

    if (notifications.length > 0) {
      await supabase.from("notifications").insert(notifications);
    }

    // 4. Send Email / SMS ONLY if Urgency is URGENT
    if (request.urgency === "urgent") {
      for (const donor of donors) {
        // Send SMS via Twilio
        if (TWILIO_ACCOUNT_SID && donor.phone) {
          await fetch(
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
                Body: `URGENT: Blood type ${request.blood_group} needed at ${request.hospital_name}. Respond via app now.`,
              }),
            }
          );
        }

        // Send Email via Resend
        if (RESEND_API_KEY && donor.email) {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "alerts@donornetwork.org", // TODO (YOU): replace with your verified Resend sending domain
              to: donor.email,
              subject: `URGENT: Blood Donation Needed (${request.blood_group})`,
              html: `<p>A patient urgently needs <strong>${request.blood_group}</strong> blood at <strong>${request.hospital_name}</strong>.</p><p>You are ${donor.distance_km} km away. Please log into the app to pledge your support.</p>`,
            }),
          });
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, notifiedCount: donors.length }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});

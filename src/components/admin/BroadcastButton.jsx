import { useState } from "react";
import { Radio } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { Button } from "../ui";

export default function BroadcastButton({ requestId }) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null); // { notifiedCount } | { error, rateLimited }

  async function handleBroadcast() {
    setSending(true);
    setResult(null);

    // TODO (YOU): this calls the deployed `dispatch-broadcast` Edge
    // Function (see supabase/functions/dispatch-broadcast/index.ts).
    // Deploy it first with: supabase functions deploy dispatch-broadcast
    // and set its secrets (RESEND_API_KEY, TWILIO_*) with:
    // supabase secrets set RESEND_API_KEY=... TWILIO_ACCOUNT_SID=... etc.
    const { data, error } = await supabase.functions.invoke("dispatch-broadcast", {
      body: { requestId },
    });

    setSending(false);
    if (error) {
      // On a non-2xx reply, supabase-js only says "Edge Function returned
      // a non-2xx status code"; the function's own message is in the body.
      let message = error.message;
      const rateLimited = error.context?.status === 429;
      try {
        const body = await error.context?.json();
        if (body?.error) message = body.error;
      } catch {
        // body wasn't JSON; keep the generic message
      }
      if (rateLimited && message === error.message) {
        message = "You've sent too many alert broadcasts this hour. Please try again later.";
      }
      setResult({ error: message, rateLimited });
      return;
    }
    setResult(data);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="secondary" onClick={handleBroadcast} disabled={sending} className="self-start">
        <Radio className="h-4 w-4" aria-hidden="true" />
        {sending ? "Sending alerts…" : "Alert nearby donors"}
      </Button>
      {result?.notifiedCount === 0 && !result?.alreadyNotifiedCount && (
        <p className="text-xs text-zinc-500">No matching donors available nearby right now.</p>
      )}
      {result?.notifiedCount === 0 && result?.alreadyNotifiedCount > 0 && (
        <p className="text-xs text-zinc-500">
          All {result.alreadyNotifiedCount} eligible donors were already alerted. No new alerts sent.
        </p>
      )}
      {result?.notifiedCount > 0 && (
        <p className="text-xs text-green-700">
          Notified {result.notifiedCount} eligible donors
          {result.alreadyNotifiedCount > 0 && ` (${result.alreadyNotifiedCount} already alerted earlier)`}.
        </p>
      )}
      {result?.failedSends > 0 && (
        <p className="text-xs text-amber-700">{result.failedSends} SMS/email sends failed. Check the function logs.</p>
      )}
      {result?.broadcastLimit && result.broadcastsUsed >= result.broadcastLimit - 2 && (
        <p className="text-xs text-zinc-500">
          {result.broadcastsUsed} of {result.broadcastLimit} broadcasts used this hour.
        </p>
      )}
      {result?.error && (
        <p className={`text-xs ${result.rateLimited ? "text-amber-700" : "text-red-700"}`} role="alert">
          {result.error}
        </p>
      )}
    </div>
  );
}

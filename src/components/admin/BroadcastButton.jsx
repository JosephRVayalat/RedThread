import { useState } from "react";
import { Radio } from "lucide-react";
import { supabase } from "../../services/supabaseClient";

export default function BroadcastButton({ requestId }) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null); // { notifiedCount } | { error }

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
      setResult({ error: error.message });
      return;
    }
    setResult(data);
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={handleBroadcast}
        disabled={sending}
        className="flex items-center gap-2 bg-urgent hover:bg-red-700 disabled:bg-gray-300 text-white font-semibold rounded-lg px-4 py-2 text-sm"
      >
        <Radio className="w-4 h-4" />
        {sending ? "Broadcasting…" : "Broadcast Alert"}
      </button>
      {result?.notifiedCount === 0 && (
        <p className="text-xs text-gray-500">No matching donors available nearby right now.</p>
      )}
      {result?.notifiedCount > 0 && (
        <p className="text-xs text-green-600">Notified {result.notifiedCount} eligible donors.</p>
      )}
      {result?.error && <p className="text-xs text-urgent">{result.error}</p>}
    </div>
  );
}

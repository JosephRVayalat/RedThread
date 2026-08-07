import { useState } from "react";
import { Radio } from "lucide-react";
import { supabase } from "../../services/supabaseClient";

export default function BroadcastButton({ requestId }) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null); // { notifiedCount } | { error }

  async function handleBroadcast() {
    setSending(true);
    setResult(null);

    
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
      {result?.notifiedCount !== undefined && (
        <p className="text-xs text-green-600">Notified {result.notifiedCount} eligible donors.</p>
      )}
      {result?.error && <p className="text-xs text-urgent">{result.error}</p>}
    </div>
  );
}

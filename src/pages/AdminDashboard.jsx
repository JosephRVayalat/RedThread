import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import CreateRequestModal from "../components/admin/CreateRequestModal";

const STATUS_STYLES = {
  open: "bg-blue-100 text-blue-700",
  fulfilled: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
};

export default function AdminDashboard() {
  const [requests, setRequests] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("blood_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) console.error(error.message);
    setRequests(data ?? []);
    setLoading(false);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display font-bold text-2xl">Blood Requests</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg px-4 py-2 text-sm"
        >
          <Plus className="w-4 h-4" />
          New Request
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : (
        <div className="flex flex-col gap-2">
          {requests.map((r) => (
            <Link
              key={r.id}
              to={`/requests/${r.id}`}
              className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-4 py-3 hover:border-brand-300"
            >
              <div>
                <p className="font-medium">{r.hospital_name}</p>
                <p className="text-xs text-gray-500">
                  {r.blood_group} · {r.units_fulfilled}/{r.units_required} units
                </p>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_STYLES[r.status]}`}>
                {r.status}
              </span>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <CreateRequestModal
          onClose={() => setShowModal(false)}
          onCreated={(newReq) => {
            setRequests((prev) => [newReq, ...prev]);
            setShowModal(false);
          }}
        />
      )}
    </div>
  );
}

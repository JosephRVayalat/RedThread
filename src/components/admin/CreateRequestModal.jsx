import { useState } from "react";
import { X } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import LocationPicker from "../donor/LocationPicker";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function CreateRequestModal({ onClose, onCreated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    hospital_name: "",
    blood_group: "O+",
    units_required: 1,
    urgency: "normal",
    radius_km: 25,
    required_date: "",
  });
  const [location, setLocation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!location) {
      setError("Please set the hospital location on the map.");
      return;
    }
    setSubmitting(true);
    setError(null);

    // hospital_location is a PostGIS GEOGRAPHY(Point) column — Supabase's
    // PostgREST accepts it as WKT text via the postgis-enabled cast below.
    const { data, error: insertError } = await supabase
      .from("blood_requests")
      .insert({
        created_by: user.id,
        hospital_name: form.hospital_name,
        hospital_address: location.address,
        hospital_location: `SRID=4326;POINT(${location.lng} ${location.lat})`,
        blood_group: form.blood_group,
        units_required: Number(form.units_required),
        urgency: form.urgency,
        radius_km: Number(form.radius_km),
        required_date: form.required_date,
      })
      .select()
      .single();

    setSubmitting(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    onCreated(data);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-lg">New Blood Request</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700">Hospital name</label>
            <input
              required
              value={form.hospital_name}
              onChange={(e) => update("hospital_name", e.target.value)}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <LocationPicker value={location} onChange={setLocation} />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700">Blood group</label>
              <select
                value={form.blood_group}
                onChange={(e) => update("blood_group", e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Units required</label>
              <input
                type="number"
                min={1}
                required
                value={form.units_required}
                onChange={(e) => update("units_required", e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700">Urgency</label>
              <select
                value={form.urgency}
                onChange={(e) => update("urgency", e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Radius (km)</label>
              <input
                type="number"
                min={1}
                value={form.radius_km}
                onChange={(e) => update("radius_km", e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Required by</label>
            <input
              type="datetime-local"
              required
              value={form.required_date}
              onChange={(e) => update("required_date", e.target.value)}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-sm text-urgent">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 text-white font-semibold rounded-lg py-2.5 text-sm"
          >
            {submitting ? "Creating…" : "Create Request"}
          </button>
        </form>
      </div>
    </div>
  );
}

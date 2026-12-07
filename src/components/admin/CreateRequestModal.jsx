import { useState } from "react";
import { X } from "lucide-react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import LocationPicker from "../donor/LocationPicker";
import { Button, Field, Input, Select } from "../ui";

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-request-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="new-request-title" className="text-lg font-semibold">
            New blood request
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Hospital name">
            <Input
              required
              value={form.hospital_name}
              onChange={(e) => update("hospital_name", e.target.value)}
            />
          </Field>

          <LocationPicker value={location} onChange={setLocation} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Blood group">
              <Select value={form.blood_group} onChange={(e) => update("blood_group", e.target.value)}>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Units required">
              <Input
                type="number"
                min={1}
                required
                value={form.units_required}
                onChange={(e) => update("units_required", e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Urgency">
              <Select value={form.urgency} onChange={(e) => update("urgency", e.target.value)}>
                <option value="normal">Routine</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Radius (km)">
              <Input
                type="number"
                min={1}
                value={form.radius_km}
                onChange={(e) => update("radius_km", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Required by">
            <Input
              type="datetime-local"
              required
              value={form.required_date}
              onChange={(e) => update("required_date", e.target.value)}
            />
          </Field>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" disabled={submitting} className="mt-2 w-full">
            {submitting ? "Creating…" : "Create request"}
          </Button>
        </form>
      </div>
    </div>
  );
}

import { useState } from "react";
import { supabase } from "../../services/supabaseClient";
import { useAuth } from "../../context/AuthContext";
import { BLOOD_GROUPS } from "../../lib/blood";
import { toEWKT } from "../../lib/format";
import { LocationPicker } from "../map";
import { Button, Field, Input, Modal, Segmented, Select } from "../ui";

// <input type="datetime-local"> wants local time without a zone.
function toLocalInput(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

export default function CreateRequestModal({ onClose, onCreated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    hospital_name: "",
    blood_group: "O+",
    units_required: 1,
    urgency: "normal",
    radius_km: 25,
    required_date: toLocalInput(new Date(Date.now() + 24 * 3_600_000)),
  });
  const [location, setLocation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!location) return setError("Set the hospital's location: search its address or tap the map.");
    setSubmitting(true);
    setError(null);
    const { data, error: insertError } = await supabase
      .from("blood_requests")
      .insert({
        created_by: user.id,
        hospital_name: form.hospital_name.trim(),
        hospital_address: location.address || form.hospital_name.trim(),
        hospital_location: toEWKT(location),
        blood_group: form.blood_group,
        units_required: Number(form.units_required),
        urgency: form.urgency,
        radius_km: Number(form.radius_km),
        // Send an absolute time so the browser's time zone is kept.
        required_date: new Date(form.required_date).toISOString(),
      })
      .select()
      .single();
    setSubmitting(false);
    if (insertError) return setError(insertError.message);
    onCreated(data);
  }

  return (
    <Modal title="New blood request" description="Compatible donors nearby can see it as soon as you create it." onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Hospital name">
          <Input required value={form.hospital_name} onChange={(e) => update("hospital_name", e.target.value)} />
        </Field>

        <LocationPicker label="Hospital location" value={location} onChange={setLocation} />

        <div className="grid grid-cols-2 gap-3">
          <Field label="Blood group">
            <Select value={form.blood_group} onChange={(e) => update("blood_group", e.target.value)}>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Units needed">
            <Input
              type="number"
              min={1}
              max={50}
              required
              value={form.units_required}
              onChange={(e) => update("units_required", e.target.value)}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-zinc-900">Urgency</span>
          <Segmented
            className="w-full"
            value={form.urgency}
            onChange={(v) => update("urgency", v)}
            options={[
              { value: "normal", label: "Routine" },
              { value: "urgent", label: "Urgent (SMS + email)" },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Needed by">
            <Input
              type="datetime-local"
              required
              min={toLocalInput(new Date())}
              value={form.required_date}
              onChange={(e) => update("required_date", e.target.value)}
            />
          </Field>
          <Field label="Alert donors within">
            <Select value={form.radius_km} onChange={(e) => update("radius_km", e.target.value)}>
              {[5, 10, 25, 50, 100].map((km) => (
                <option key={km} value={km}>
                  {km} km
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={submitting} className="mt-2 w-full">
          {submitting ? "Creating…" : "Create request"}
        </Button>
      </form>
    </Modal>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { Award, HeartHandshake } from "lucide-react";
import { supabase } from "../services/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useMyPledges } from "../hooks/useMyPledges";
import { formatDate, toEWKT } from "../lib/format";
import CompatibilityGuide from "../components/donor/CompatibilityGuide";
import BloodGroupPicker from "../components/donor/BloodGroupPicker";
import { LocationPicker } from "../components/map";
import { BloodBadge, Button, Card, EmptyState, Field, Input, Skeleton, useToast } from "../components/ui";

export default function ProfilePage() {
  const { isAdmin } = useAuth();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-semibold">Your profile</h1>
        <p className="text-sm text-zinc-500">
          {isAdmin ? "Your contact details." : "Keep these up to date so the right requests reach you."}
        </p>
      </div>
      <ContactSection />
      {!isAdmin && <DonorSection />}
      {!isAdmin && <HistorySection />}
    </div>
  );
}

function Section({ title, description, children, aside }) {
  return (
    <Card className="grid gap-6 p-5 sm:p-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="flex flex-col gap-1">
        <h2 className="font-body text-[15px] font-semibold">{title}</h2>
        {description && <p className="text-[13px] text-zinc-500">{description}</p>}
        {aside}
      </div>
      <div className="min-w-0">{children}</div>
    </Card>
  );
}

function ContactSection() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "" });
  const [saving, setSaving] = useState(false);
  const dirty = form.full_name !== (profile?.full_name ?? "") || form.phone !== (profile?.phone ?? "");

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: form.full_name.trim(), phone: form.phone.trim() })
      .eq("id", user.id);
    setSaving(false);
    if (error) return toast.error("Couldn't save your details", error.message);
    toast.success("Details saved");
    refreshProfile();
  }

  return (
    <Section title="Contact details" description="Hospitals use your phone number to arrange donations.">
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name">
            <Input required autoComplete="name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </Field>
          <Field label="Phone">
            <Input required type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Email">
          <Input value={user?.email ?? ""} disabled />
        </Field>
        <Button type="submit" disabled={!dirty || saving} className="self-start">
          {saving ? "Saving…" : "Save details"}
        </Button>
      </form>
    </Section>
  );
}

function DonorSection() {
  const { user, donorProfile, refreshProfile } = useAuth();
  const toast = useToast();
  const isNew = !donorProfile;
  const [group, setGroup] = useState(donorProfile?.blood_group ?? "O+");
  const [lastDonated, setLastDonated] = useState(donorProfile?.last_donated_at ?? "");
  const [location, setLocation] = useState(
    donorProfile?.location_lat != null
      ? { lat: donorProfile.location_lat, lng: donorProfile.location_lng, address: donorProfile.formatted_address }
      : null
  );
  const [saving, setSaving] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  async function save(e) {
    e.preventDefault();
    if (!location) return toast.error("Pick your location", "Search an address or tap the map.");
    setSaving(true);
    const row = {
      id: user.id,
      blood_group: group,
      location: toEWKT(location),
      formatted_address: location.address || "Location set on map",
      last_donated_at: lastDonated || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = isNew
      ? await supabase.from("donor_profiles").insert(row)
      : await supabase.from("donor_profiles").update(row).eq("id", user.id);
    setSaving(false);
    if (error) return toast.error("Couldn't save your donor details", error.message);
    toast.success(isNew ? "You're registered as a donor" : "Donor details saved", "Requests near you will use these details.");
    refreshProfile();
  }

  return (
    <Section
      title="Donor details"
      description="Your blood group and where you are decide which requests you see."
      aside={
        <div className="mt-4 hidden md:block">
          <CompatibilityGuide group={group} />
        </div>
      }
    >
      <form onSubmit={save} className="flex flex-col gap-5">
        <BloodGroupPicker value={group} onChange={setGroup} />
        <LocationPicker label="Where you live or work" value={location} onChange={setLocation} />
        <Field label="Last donation (anywhere)">
          <Input type="date" max={today} value={lastDonated ?? ""} onChange={(e) => setLastDonated(e.target.value)} className="sm:max-w-[220px]" />
          <span className="text-xs font-normal text-zinc-500">
            Donated somewhere else? Add the date so we don't alert you too soon. Leave empty if never.
          </span>
        </Field>
        <Button type="submit" disabled={saving} className="self-start">
          {saving ? "Saving…" : isNew ? "Register as donor" : "Save donor details"}
        </Button>
      </form>
    </Section>
  );
}

function HistorySection() {
  const { donorProfile } = useAuth();
  const { completed, loading } = useMyPledges();
  if (!donorProfile) return null;

  return (
    <Section
      title="Your donations"
      description="Donations arranged through RedThread."
      aside={
        completed.length > 0 && (
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-red-50 p-4">
            <Award className="h-8 w-8 flex-none text-brand-600" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-display text-2xl font-bold text-brand-600">{completed.length}</span>
              <span className="text-xs text-red-900/70">
                {completed.length === 1 ? "donation" : "donations"}, each can help up to 3 patients
              </span>
            </div>
          </div>
        )
      }
    >
      {loading ? (
        <Skeleton className="h-24" />
      ) : completed.length === 0 ? (
        <EmptyState icon={HeartHandshake} title="No donations yet" className="border-dashed shadow-none">
          When a hospital records your donation, it shows up here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-100">
          {completed.map((p) => (
            <li key={p.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              <BloodBadge group={p.blood_requests?.blood_group ?? "?"} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col">
                {p.blood_requests ? (
                  <Link to={`/requests/${p.request_id}`} className="truncate font-medium hover:text-blue-700">
                    {p.blood_requests.hospital_name}
                  </Link>
                ) : (
                  <span className="font-medium">Hospital request</span>
                )}
                <span className="text-xs text-zinc-500">{formatDate(p.completed_at ?? p.pledged_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

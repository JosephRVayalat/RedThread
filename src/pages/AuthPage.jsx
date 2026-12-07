import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, Droplet, MapPin } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import LocationPicker from "../components/donor/LocationPicker";
import { Button, Card, Field, Input, Logo, Segmented } from "../components/ui";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const FEATURES = [
  { icon: MapPin, title: "Matched by distance", text: "Only requests within reach of you." },
  { icon: Droplet, title: "Compatible groups", text: "Every type that can safely give." },
  { icon: Bell, title: "Live alerts", text: "SMS, email and in-app." },
];

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // 'login' | 'register' | 'forgot'
  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
    bloodGroup: "O+",
  });
  const [location, setLocation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setSubmitting(false);
      if (error) return setError(error.message);
      setNotice("If an account exists for that email, we've sent a link to reset your password.");
      return;
    }

    if (mode === "login") {
      const { error } = await signIn({ email: form.email, password: form.password });
      setSubmitting(false);
      if (error) return setError(error.message);
      navigate("/");
      return;
    }

    // Register
    if (!location) {
      setSubmitting(false);
      setError("Please set your location so nearby requests can find you.");
      return;
    }

    const { data, error: signUpError } = await signUp({
      email: form.email,
      password: form.password,
      fullName: form.fullName,
      phone: form.phone,
    });
    if (signUpError) {
      setSubmitting(false);
      return setError(signUpError.message);
    }

    // Create the donor_profiles row (requires the auth trigger from the
    // migration to have already created public.profiles for this user —
    // see supabase/migrations comment on handle_new_user).
    if (data.user) {
      const { error: donorError } = await supabase.from("donor_profiles").insert({
        id: data.user.id,
        blood_group: form.bloodGroup,
        location: `SRID=4326;POINT(${location.lng} ${location.lat})`,
        formatted_address: location.address,
      });
      if (donorError) {
        setSubmitting(false);
        return setError(donorError.message);
      }
    }

    setSubmitting(false);
    // TODO (YOU): if you enable "Confirm email" in Supabase Auth, there is
    // no session yet at this point — show a "check your email" message
    // instead of navigating straight to the dashboard.
    navigate("/dashboard");
  }

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";

  function switchMode(m) {
    setMode(m);
    setError(null);
    setNotice(null);
  }

  return (
    <div className="flex min-h-screen flex-wrap bg-zinc-50">
      <section className="flex min-w-0 flex-[1_1_480px] flex-col justify-between gap-12 bg-zinc-900 px-8 py-10 text-zinc-50 sm:px-14 sm:py-12">
        <Logo dark />

        <div className="flex max-w-md flex-col gap-5">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-blue-300">For donors and hospitals</p>
          <h1 className="text-4xl font-bold leading-tight sm:text-[44px]">
            The right donor, close by, when it matters.
          </h1>
          <p className="text-base leading-relaxed text-zinc-400">
            RedThread connects hospitals with donors. A hospital posts a request; compatible donors nearby get an
            alert by SMS and email, and pledge in one tap.
          </p>
        </div>

        <div className="grid max-w-lg grid-cols-1 gap-5 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col gap-2">
              <Icon className="h-5 w-5 text-blue-300" aria-hidden="true" />
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-[13px] leading-snug text-zinc-400">{text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex min-w-0 flex-[1_1_520px] items-center justify-center px-4 py-12">
        <Card className="flex w-full max-w-md flex-col gap-6 p-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl font-semibold">
              {isForgot ? "Reset your password" : isRegister ? "Become a donor" : "Welcome back"}
            </h2>
            <p className="text-sm text-zinc-500">
              {isForgot
                ? "Enter your email and we'll send you a link to choose a new password."
                : isRegister
                  ? "It takes a minute. You can pause alerts any time."
                  : "Sign in to see requests near you."}
            </p>
          </div>

          {!isForgot && (
            <Segmented
              className="w-full"
              value={mode}
              onChange={switchMode}
              options={[
                { value: "login", label: "Sign in" },
                { value: "register", label: "Register" },
              ]}
            />
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isRegister && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Full name">
                  <Input
                    required
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(e) => update("fullName", e.target.value)}
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    required
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => update("phone", e.target.value)}
                  />
                </Field>
              </div>
            )}

            <Field label="Email">
              <Input
                required
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </Field>
            {!isForgot && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-medium text-zinc-900">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-[13px] font-medium text-blue-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  id="password"
                  required
                  type="password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                />
              </div>
            )}

            {isRegister && (
              <>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-medium text-zinc-900">Blood group</legend>
                  <div className="grid grid-cols-4 gap-2">
                    {BLOOD_GROUPS.map((bg) => {
                      const selected = form.bloodGroup === bg;
                      return (
                        <button
                          key={bg}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => update("bloodGroup", bg)}
                          className={`h-10 rounded-lg border text-sm font-semibold transition-colors ${
                            selected
                              ? "border-brand-600 bg-red-50 text-brand-600"
                              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                          }`}
                        >
                          {bg}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <LocationPicker value={location} onChange={setLocation} />
              </>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}

            {notice && (
              <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                {notice}
              </p>
            )}

            <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
              {submitting
                ? "Please wait…"
                : isForgot
                  ? "Send reset link"
                  : isRegister
                    ? "Create donor account"
                    : "Sign in"}
            </Button>
          </form>

          {isForgot && (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="flex items-center justify-center gap-1 text-sm font-medium text-blue-700 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to sign in
            </button>
          )}

          <p className="text-center text-[13px] text-zinc-500">
            Hospital staff? Admin accounts are set up by the network team.
          </p>
        </Card>
      </section>
    </div>
  );
}

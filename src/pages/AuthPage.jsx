import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Droplet } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import LocationPicker from "../components/donor/LocationPicker";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // 'login' | 'register'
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

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6">
        <div className="flex flex-col items-center mb-6">
          <Droplet className="w-8 h-8 fill-brand-600 text-brand-600" />
          <h1 className="font-display font-bold text-xl mt-2">Blood Donor Network</h1>
          <p className="text-sm text-gray-500">
            {mode === "login" ? "Sign in to your account" : "Register as a donor"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {mode === "register" && (
            <>
              <input
                required
                placeholder="Full name"
                value={form.fullName}
                onChange={(e) => update("fullName", e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </>
          )}

          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />
          <input
            required
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          />

          {mode === "register" && (
            <>
              <div>
                <label className="text-sm font-medium text-gray-700">Blood group</label>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => update("bloodGroup", e.target.value)}
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <LocationPicker value={location} onChange={setLocation} />
            </>
          )}

          {error && <p className="text-sm text-urgent">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 text-white font-semibold rounded-lg py-2.5 text-sm"
          >
            {submitting ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === "login" ? "register" : "login")}
          className="mt-4 text-sm text-gray-500 hover:text-brand-600 w-full text-center"
        >
          {mode === "login" ? "Need an account? Register" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../services/supabaseClient";
import { Button, Card, Field, Input, Logo } from "../components/ui";

// Landing page for the link in Supabase's password-reset email.
// supabase-js reads the recovery token from the URL and signs the user in,
// so by the time loading finishes there is a session we can update.
export default function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) return setError("Use at least 6 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) return setError(error.message);
    setDone(true);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zinc-50 px-4 py-12">
      <Logo />
      <Card className="flex w-full max-w-md flex-col gap-6 p-8">
        {loading ? (
          <p className="text-sm text-zinc-500">Checking your reset link…</p>
        ) : !user ? (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-semibold">Link expired</h1>
              <p className="text-sm text-zinc-500">
                This reset link is invalid or has expired. Request a new one from the sign-in page.
              </p>
            </div>
            <Link
              to="/auth"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Back to sign in
            </Link>
          </>
        ) : done ? (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-semibold">Password updated</h1>
              <p className="text-sm text-zinc-500">You're signed in with your new password.</p>
            </div>
            <Button size="lg" onClick={() => navigate("/")}>
              Continue
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-semibold">Choose a new password</h1>
              <p className="text-sm text-zinc-500">For {user.email}</p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Field label="New password">
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <Field label="Confirm new password">
                <Input
                  required
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </Field>
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={submitting} className="w-full">
                {submitting ? "Saving…" : "Update password"}
              </Button>
            </form>
          </>
        )}
      </Card>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../services/supabaseClient";
import NotificationBell from "./NotificationBell";
import { Badge, Button, Logo, cn } from "../ui";

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [bloodGroup, setBloodGroup] = useState(null);

  // Blood type only exists for donors (it lives in donor_profiles, not
  // profiles) — admins won't have one, so this just stays null for them.
  useEffect(() => {
    if (!user || isAdmin) {
      setBloodGroup(null);
      return;
    }
    supabase
      .from("donor_profiles")
      .select("blood_group")
      .eq("id", user.id)
      .single()
      .then(({ data }) => setBloodGroup(data?.blood_group ?? null));
  }, [user, isAdmin]);

  async function handleSignOut() {
    await signOut();
    navigate("/auth");
  }

  // The sign-in and reset pages have their own full-screen layout and logo.
  if (pathname === "/auth" || pathname === "/reset-password") return null;

  const linkClass = ({ isActive }) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
      isActive ? "bg-blue-50 text-blue-700" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
    );
  const initials = (profile?.full_name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <nav className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-6">
          <Link to="/" aria-label="RedThread home">
            <Logo />
          </Link>
          {user && (
            <div className="flex items-center gap-1">
              {isAdmin ? (
                <>
                  <NavLink to="/admin" end className={linkClass}>
                    Requests
                  </NavLink>
                  <NavLink to="/admin/analytics" className={linkClass}>
                    Analytics
                  </NavLink>
                </>
              ) : (
                <NavLink to="/dashboard" className={linkClass}>
                  Dashboard
                </NavLink>
              )}
            </div>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <NotificationBell />

            {profile && (
              <div className="flex h-10 items-center gap-2 rounded-lg border border-zinc-200 pl-1 pr-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 text-xs font-semibold text-blue-700">
                  {initials || "?"}
                </span>
                <span className="hidden text-sm font-medium text-zinc-900 sm:inline">{profile.full_name}</span>
                {bloodGroup && <Badge tone="blood">{bloodGroup}</Badge>}
              </div>
            )}

            <Button variant="ghost" size="md" onClick={handleSignOut} className="px-3">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
}

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Droplet, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../services/supabaseClient";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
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

  return (
    <nav className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-display font-bold text-brand-600">
          <Droplet className="w-6 h-6 fill-brand-600 text-brand-600" />
          Blood Donor Network
        </Link>

        {user && (
          <div className="flex items-center gap-5">
            {isAdmin ? (
              <>
                <Link to="/admin" className="text-sm font-medium text-gray-700 hover:text-brand-600">
                  Requests
                </Link>
                <Link
                  to="/admin/analytics"
                  className="text-sm font-medium text-gray-700 hover:text-brand-600"
                >
                  Analytics
                </Link>
              </>
            ) : (
              <Link to="/dashboard" className="text-sm font-medium text-gray-700 hover:text-brand-600">
                Dashboard
              </Link>
            )}
            <NotificationBell />

            {profile && (
              <div className="flex items-center gap-2 pl-1">
                <span className="text-sm font-medium text-gray-700">{profile.full_name}</span>
                {bloodGroup && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-50 text-brand-600">
                    {bloodGroup}
                  </span>
                )}
              </div>
            )}

            <button
              onClick={handleSignOut}
              className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-brand-600"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

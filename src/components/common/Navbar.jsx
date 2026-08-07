import { Link, useNavigate } from "react-router-dom";
import { Droplet, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const { user, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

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

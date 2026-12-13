import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { initials } from "../../lib/format";
import NotificationBell from "./NotificationBell";
import { ADMIN_NAV, DONOR_NAV, FULL_SCREEN_ROUTES } from "./navItems";
import { Badge, Button, Logo, cn } from "../ui";

export default function Navbar() {
  const { user, profile, donorProfile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // The sign-in and reset pages have their own full-screen layout and logo.
  if (FULL_SCREEN_ROUTES.includes(pathname)) return null;

  async function handleSignOut() {
    await signOut();
    navigate("/auth");
  }

  const items = (isAdmin ? ADMIN_NAV : DONOR_NAV).filter((i) => !i.mobileOnly);
  const linkClass = ({ isActive }) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
      isActive ? "bg-blue-50 text-blue-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
    );

  return (
    <nav className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-6">
          <Link to="/" aria-label="RedThread home">
            <Logo />
          </Link>
          {user && (
            <div className="hidden items-center gap-1 md:flex">
              {items.map((i) => (
                <NavLink key={i.to} to={i.to} end={i.end} className={linkClass}>
                  {i.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <NotificationBell />
            {profile && (
              <Link
                to="/profile"
                className="flex h-10 items-center gap-2 rounded-lg border border-zinc-200 pl-1 pr-1 transition-colors hover:bg-zinc-50 sm:pr-2.5"
                aria-label="Your profile"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 text-xs font-semibold text-blue-700">
                  {initials(profile.full_name) || "?"}
                </span>
                <span className="hidden text-sm font-medium text-zinc-900 sm:inline">{profile.full_name}</span>
                {donorProfile && (
                  <Badge tone="blood" className="hidden sm:inline-flex">
                    {donorProfile.blood_group}
                  </Badge>
                )}
              </Link>
            )}
            <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
}

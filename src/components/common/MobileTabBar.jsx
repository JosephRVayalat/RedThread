import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ADMIN_NAV, DONOR_NAV, FULL_SCREEN_ROUTES } from "./navItems";
import { cn } from "../ui";

// Bottom tab bar on phones, where most donors open the app.
export default function MobileTabBar() {
  const { user, isAdmin } = useAuth();
  const { pathname } = useLocation();
  if (!user || FULL_SCREEN_ROUTES.includes(pathname)) return null;
  const items = isAdmin ? ADMIN_NAV : DONOR_NAV;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="flex">
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  isActive ? "text-blue-700" : "text-zinc-500"
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

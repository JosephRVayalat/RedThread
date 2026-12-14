import { BarChart3, ClipboardList, LayoutDashboard, UserRound, Users } from "lucide-react";

export const ADMIN_NAV = [
  { to: "/admin", label: "Requests", icon: ClipboardList, end: true },
  { to: "/admin/donors", label: "Donors", icon: Users },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: UserRound, mobileOnly: true },
];

export const DONOR_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/profile", label: "Profile", icon: UserRound },
];

// Pages with their own full-screen layout: no navbar or tab bar.
export const FULL_SCREEN_ROUTES = ["/auth", "/reset-password"];

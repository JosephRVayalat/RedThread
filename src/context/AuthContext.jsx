import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../services/supabaseClient";

const AuthContext = createContext(null);

// donor_profiles columns plus the computed ones from the migrations.
export const DONOR_PROFILE_COLUMNS =
  "*, location_lat, location_lng, next_eligible_on, donation_count";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null); // public.profiles row (has .role)
  const [donorProfile, setDonorProfile] = useState(null); // public.donor_profiles row, donors only
  const [loading, setLoading] = useState(true);
  const loadedFor = useRef(null); // user id whose profiles are loaded or loading

  const loadProfiles = useCallback(async (userId) => {
    const [{ data: p, error: pErr }, { data: d }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("donor_profiles").select(DONOR_PROFILE_COLUMNS).eq("id", userId).maybeSingle(),
    ]);
    if (pErr) console.error("Failed to load profile:", pErr.message);
    setProfile(p ?? null);
    setDonorProfile(d ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    // onAuthStateChange fires INITIAL_SESSION straight away, so it
    // covers the first load as well as later sign-ins and sign-outs.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user) {
        // Token refreshes fire this too; only reload for a new user.
        if (loadedFor.current === next.user.id) return;
        loadedFor.current = next.user.id;
        setLoading(true);
        // Supabase advises not awaiting other calls inside this callback.
        setTimeout(() => loadProfiles(next.user.id), 0);
      } else {
        loadedFor.current = null;
        setProfile(null);
        setDonorProfile(null);
        setLoading(false);
      }
    });
    return () => subscription.unsubscribe();
  }, [loadProfiles]);

  const userId = session?.user?.id;

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      donorProfile,
      isAdmin: profile?.role === "admin",
      loading,
      signUp: ({ email, password, fullName, phone, bloodGroup, location }) =>
        supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            // The database creates profiles and donor_profiles rows from
            // this metadata (handle_new_user), so signup works with or
            // without "Confirm email".
            data: {
              full_name: fullName,
              phone,
              blood_group: bloodGroup,
              lat: location ? String(location.lat) : null,
              lng: location ? String(location.lng) : null,
              address: location?.address ?? null,
            },
          },
        }),
      signIn: ({ email, password }) => supabase.auth.signInWithPassword({ email, password }),
      signOut: () => supabase.auth.signOut(),
      refreshProfile: () => (userId ? loadProfiles(userId) : Promise.resolve()),
    }),
    [session, profile, donorProfile, loading, userId, loadProfiles]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

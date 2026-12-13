import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/common/Navbar";
import MobileTabBar from "./components/common/MobileTabBar";
import ProtectedRoute from "./components/common/ProtectedRoute";
import { PageLoader } from "./components/common/PageLoader";
import { ToastProvider } from "./components/ui";

// Each page is its own chunk, so a donor never downloads admin code.
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const DonorDashboard = lazy(() => import("./pages/DonorDashboard"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const RequestDetailPage = lazy(() => import("./pages/RequestDetailPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminDonorsPage = lazy(() => import("./pages/AdminDonorsPage"));
const AdminAnalyticsPage = lazy(() => import("./pages/AdminAnalyticsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function Home() {
  const { isAdmin } = useAuth();
  return <Navigate to={isAdmin ? "/admin" : "/dashboard"} replace />;
}

const signedIn = (el) => <ProtectedRoute>{el}</ProtectedRoute>;
const adminOnly = (el) => <ProtectedRoute adminOnly>{el}</ProtectedRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Navbar />
          {/* pb leaves room for the mobile tab bar */}
          <main className="pb-24 md:pb-0">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/" element={signedIn(<Home />)} />
                <Route path="/dashboard" element={signedIn(<DonorDashboard />)} />
                <Route path="/profile" element={signedIn(<ProfilePage />)} />
                <Route path="/requests/:id" element={signedIn(<RequestDetailPage />)} />
                <Route path="/admin" element={adminOnly(<AdminDashboard />)} />
                <Route path="/admin/donors" element={adminOnly(<AdminDonorsPage />)} />
                <Route path="/admin/analytics" element={adminOnly(<AdminAnalyticsPage />)} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          <MobileTabBar />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

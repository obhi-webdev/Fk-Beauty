import PrivacyPolicy from "./pages/public/PrivacyPolicy";
import "./styles/media-library.css";
import "./styles/orders.css";
import "./styles/public-landing.css";
import PublicLandingPage from "./pages/public/PublicLandingPage";
import "./styles/builder.css";
import LandingPageEditor from "./pages/admin/LandingPageEditor";
import "./styles/landing-pages.css";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";

import "./styles/admin.css";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          <Route
            path="/:slug/privacy-policy"
            element={<PrivacyPolicy />}
          />

          <Route
            path="/"
            element={<Navigate to="/admin" replace />}
          />

          <Route
            path="/admin/login"
            element={<AdminLogin />}
          />

          <Route element={<ProtectedRoute />}>
            <Route
              path="/admin"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/pages"
              element={<AdminDashboard />}
            />
            <Route
              path="/admin/orders"
              element={<AdminDashboard />}
            />
            <Route
              path="/admin/media"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/analytics"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/settings"
              element={<AdminDashboard />}
            />



            <Route
              path="/admin/pages/:id/edit"
              element={<LandingPageEditor />}
            />
          </Route>

          <Route
            path="*"
            element={
              <main className="ms-loading">
                <h1>404</h1>
                <p>Page not found</p>
                <a href="/admin">Back to Dashboard</a>
              </main>
            }
          />

        <Route
          path="/:slug"
          element={<PublicLandingPage />}
        />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

import "./styles/premium-landing.css";

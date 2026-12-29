import WorkspaceSettings from "./WorkspaceSettings";
import Overview from "./Overview";
import Analytics from "./Analytics";
import MediaLibraryPage from "./MediaLibraryPage";
import Orders from "./Orders";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import LandingPages from "./LandingPages";

import {
  Layers3,
  LayoutDashboard,
  PanelsTopLeft,
  ShoppingBag,
  Image,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, ready: true, path: "/admin" },
  { label: "Landing Pages", icon: PanelsTopLeft, ready: true, path: "/admin/pages" },
  { label: "Orders", icon: ShoppingBag, ready: true, path: "/admin/orders" },
  { label: "Media Library", icon: Image, ready: true, path: "/admin/media" },
  { label: "Analytics", icon: ChartNoAxesCombined, ready: true, path: "/admin/analytics" },
  { label: "Settings", icon: Settings, ready: true, path: "/admin/settings" },
];

export default function AdminDashboard() {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isPages = location.pathname === "/admin/pages";
  const isOrders = location.pathname === "/admin/orders";
  const isMedia = location.pathname === "/admin/media";
  const isAnalytics = location.pathname === "/admin/analytics";
  const isSettings = location.pathname === "/admin/settings";

  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setError("");

    try {
      await logout();
    } catch {
      setError("Logout failed. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="ms-dashboard">

      {menuOpen && (
        <button
          className="ms-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={
        `ms-sidebar ${menuOpen ? "is-open" : ""}`
      }>

        <div className="ms-sidebar-brand">
          <div className="ms-brand-icon">
            <Layers3 size={23} />
          </div>
          <div>
            <strong>MOAS Studio</strong>
            <small>Landing Page Manager</small>
          </div>
          <button
            className="ms-mobile-close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="ms-nav-heading">
          WORKSPACE
        </div>

        <nav className="ms-navigation">
          {navigation.map(item => (
            <button
              key={item.label}
              className={location.pathname === item.path ? "active" : ""}
              onClick={() => {
                if (item.path) {
                  navigate(item.path);
                  setMenuOpen(false);
                }
              }}
              disabled={!item.ready}
              title={
                item.ready ? item.label : "Coming soon"
              }
            >
              <item.icon size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="ms-sidebar-bottom">

          <div className="ms-admin-profile">
            <div className="ms-avatar">
              {admin.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{admin.name}</strong>
              <small>Super Administrator</small>
            </div>
          </div>

          <button
            className="ms-logout"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut
              ? <LoaderCircle
                  size={18}
                  className="ms-spinner"
                />
              : <LogOut size={18} />}
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>

          {error && (
            <p className="ms-error" role="alert">{error}</p>
          )}

        </div>

      </aside>

      <div className="ms-dashboard-main">

        <header className="ms-topbar">

          <button
            className="ms-mobile-menu"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={24} />
          </button>

          <div>
            <strong>{isSettings ? "Settings" : isAnalytics ? "Analytics" : isMedia ? "Media Library" : isOrders ? "Orders" : isPages ? "Landing Pages" : "Overview"}</strong>
            <small>Workspace / {isSettings ? "Settings" : isAnalytics ? "Analytics" : isMedia ? "Media Library" : isOrders ? "Orders" : isPages ? "Landing Pages" : "Dashboard"}</small>
          </div>

          <div className="ms-secure-status">
            <ShieldCheck size={18} />
            <span>Authenticated</span>
          </div>

        </header>

        <main className="ms-dashboard-content">
          {isSettings ? <WorkspaceSettings admin={admin} /> : isAnalytics ? <Analytics /> : isMedia ? <MediaLibraryPage /> : isOrders ? <Orders /> : isPages ? <LandingPages /> : <Overview admin={admin} />}
        </main>

      </div>

    </div>
  );
}

import { useState } from "react";
import { Navigate } from "react-router-dom";

import {
  Layers3,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

export default function AdminLogin() {
  const {
    admin,
    loading,
    login,
    sessionError,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      setPassword("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to sign in. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="ms-loading">
        <LoaderCircle className="ms-spinner" />
        <span>Loading workspace...</span>
      </div>
    );
  }

  if (admin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <main className="ms-login-page">

      <section className="ms-login-brand">

        <div className="ms-brand-top">
          <div className="ms-brand-icon">
            <Layers3 size={27} />
          </div>
          <span>MOAS LANDING STUDIO</span>
        </div>

        <div className="ms-brand-content">
          <div className="ms-brand-tag">
            YOUR CONVERSION WORKSPACE
          </div>

          <h1>
            Build.<br />
            Publish.<br />
            <span>Convert.</span>
          </h1>

          <p>
            Create high-converting landing pages
            and manage your business from one
            powerful workspace.
          </p>

          <div className="ms-brand-features">
            {[
              "Dynamic landing page builder",
              "Centralized order management",
              "Advanced conversion tracking",
            ].map(item => (
              <div key={item}>
                <CheckCircle2 size={19} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="ms-brand-footer">
          Powered by MOAS
        </div>

      </section>

      <section className="ms-login-main">

        <div className="ms-login-card">

          <div className="ms-login-eyebrow">
            ADMIN PORTAL
          </div>

          <h2>Welcome back.</h2>

          <p className="ms-login-subtitle">
            Sign in to manage your workspace.
          </p>

          <form onSubmit={handleSubmit}>

            {(error || sessionError) && (
              <div className="ms-error" role="alert">
                <AlertCircle size={18} />
                <span>{error || sessionError}</span>
              </div>
            )}

            <div className="ms-field">
              <label htmlFor="admin-email">
                Email address
              </label>

              <div className="ms-input-wrap">
                <Mail size={19} />

                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  placeholder="Enter your email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  maxLength={254}
                />
              </div>
            </div>

            <div className="ms-field">
              <label htmlFor="admin-password">
                Password
              </label>

              <div className="ms-input-wrap">
                <LockKeyhole size={19} />

                <input
                  id="admin-password"
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  maxLength={72}
                />

                <button
                  type="button"
                  className="ms-password-toggle"
                  aria-label={
                    visible ? "Hide password" : "Show password"
                  }
                  onClick={() => setVisible(!visible)}
                >
                  {visible
                    ? <EyeOff size={19} />
                    : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="ms-login-button"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={19}
                    className="ms-spinner"
                  />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in to Dashboard
                  <ArrowRight size={19} />
                </>
              )}
            </button>

          </form>

          <div className="ms-security-note">
            <ShieldCheck size={17} />
            Secure administrator access
          </div>

        </div>

        <footer className="ms-login-footer">
          © {new Date().getFullYear()} MOAS Landing Studio
        </footer>

      </section>

    </main>
  );
}

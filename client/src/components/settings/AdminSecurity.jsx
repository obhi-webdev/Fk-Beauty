import { useRef, useState } from "react";

import {
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Monitor,
  Info,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

import "../../styles/admin-profile.css";
import "../../styles/admin-security.css";

function PasswordField({
  id,
  label,
  value,
  onChange,
  disabled,
  autoComplete,
}) {

  const [visible, setVisible] = useState(false);

  return (
    <div className="ap-field">

      <label htmlFor={id}>{label}</label>

      <div className="ap-password">

        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          disabled={disabled}
          onChange={event => onChange(event.target.value)}
          placeholder={label}
        />

        <button
          type="button"
          disabled={disabled}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible(value => !value)}
        >
          {visible
            ? <EyeOff size={18} />
            : <Eye size={18} />}
        </button>

      </div>

    </div>
  );

}

function bytes(value) {
  return new TextEncoder().encode(value).length;
}

function getError(error) {

  if (error.response?.status === 429) {
    return "Too many attempts. Please try again later.";
  }

  if (error.response?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }

  return error.response?.data?.message ||
    "Unable to complete the request.";

}

export default function AdminSecurity() {

  const {
    changePassword,
    revokeSessions,
  } = useAuth();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const [revokePassword, setRevokePassword] = useState("");
  const [showRevoke, setShowRevoke] = useState(false);

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fieldVersion, setFieldVersion] = useState(0);

  const lock = useRef(false);

  const validLength =
    next.length >= 12 &&
    bytes(next) <= 72 &&
    next.trim().length > 0;

  const matches =
    confirm.length > 0 &&
    next === confirm;

  const different =
    Boolean(next) &&
    next !== current;

  const canChange =
    current.length > 0 &&
    bytes(current) <= 72 &&
    validLength &&
    matches &&
    different &&
    !busy;

  const canRevoke =
    revokePassword.length > 0 &&
    bytes(revokePassword) <= 72 &&
    !busy;

  function clearMessages() {
    setError("");
    setMessage("");
  }

  function clearFields() {
    setCurrent("");
    setNext("");
    setConfirm("");
    setFieldVersion(value => value + 1);
  }

  async function submitPassword() {

    if (!canChange || lock.current) return;

    lock.current = true;
    clearMessages();
    setBusy("password");

    try {

      const result = await changePassword({
        currentPassword: current,
        newPassword: next,
      });

      clearFields();
      setRevokePassword("");
      setShowRevoke(false);

      setMessage(
        result.message ||
        "Password changed successfully."
      );

    } catch (error) {

      setError(getError(error));
      clearFields();

    } finally {

      lock.current = false;
      setBusy("");

    }

  }

  async function submitRevoke() {

    if (!canRevoke || lock.current) return;

    lock.current = true;
    clearMessages();
    setBusy("revoke");

    try {

      await revokeSessions(revokePassword);

      setRevokePassword("");
      setShowRevoke(false);
      clearFields();

    } catch (error) {

      setError(getError(error));
      setRevokePassword("");
      setShowRevoke(false);

    } finally {

      lock.current = false;
      setBusy("");

    }

  }

  return (

    <section
      className="as-security"
      aria-busy={Boolean(busy)}
    >

      <div className="as-intro">

        <div className="as-intro-icon">
          <ShieldCheck size={26} />
        </div>

        <div>
          <h3>Account Protection</h3>
          <p>Manage your password and administrator sessions.</p>
        </div>

      </div>

      {error && (
        <div className="ap-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="ap-success" role="status">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      <div className="as-card">

        <div className="as-card-heading">

          <LockKeyhole size={21} />

          <div>
            <h3>Change Password</h3>
            <p>Update your administrator login password.</p>
          </div>

        </div>

        <div
          className="as-fields"
          key={fieldVersion}
        >

          <PasswordField
            id="as-current-password"
            label="Current Password"
            value={current}
            onChange={setCurrent}
            disabled={Boolean(busy)}
            autoComplete="current-password"
          />

          <PasswordField
            id="as-new-password"
            label="New Password"
            value={next}
            onChange={setNext}
            disabled={Boolean(busy)}
            autoComplete="new-password"
          />

          <PasswordField
            id="as-confirm-password"
            label="Confirm New Password"
            value={confirm}
            onChange={setConfirm}
            disabled={Boolean(busy)}
            autoComplete="new-password"
          />

        </div>

        <div className="as-requirements">

          <strong>Password requirements</strong>

          {[
            [
              validLength,
              "At least 12 characters, maximum 72 UTF-8 bytes"
            ],
            [
              different,
              "Different from your current password"
            ],
            [
              matches,
              "New password and confirmation match"
            ],
          ].map(([valid, label]) => (

            <div
              key={label}
              className={valid ? "as-valid" : ""}
            >

              {valid
                ? <CheckCircle2 size={15} />
                : <span className="as-empty-circle" />}

              <span>{label}</span>

            </div>

          ))}

        </div>

        <div className="as-info">

          <Info size={17} />

          <span>
            Changing your password revokes previous
            login sessions and renews the current
            browser session.
          </span>

        </div>

        <div className="as-actions">

          <button
            type="button"
            className="as-secondary"
            disabled={Boolean(busy)}
            onClick={() => {
              clearFields();
              clearMessages();
            }}
          >
            Clear
          </button>

          <button
            type="button"
            className="as-primary"
            disabled={!canChange}
            onClick={submitPassword}
          >

            {busy === "password"
              ? <LoaderCircle size={16} className="ap-spin" />
              : <LockKeyhole size={16} />}

            {busy === "password"
              ? "Updating..."
              : "Change Password"}

          </button>

        </div>

      </div>

      <div className="as-card">

        <div className="as-card-heading">

          <Monitor size={21} />

          <div>
            <h3>Session Management</h3>
            <p>Control access to your administrator account.</p>
          </div>

        </div>

        <div className="as-session">

          <Monitor size={25} />

          <div>
            <strong>Current Browser</strong>
            <small>Authenticated administrator session</small>
          </div>

          <span className="as-active">
            <span />
            Active
          </span>

        </div>

        <div className="as-danger-zone">

          <h4>Logout All Devices</h4>

          <p>
            Revoke every active login session,
            including this browser. You will
            need to sign in again.
          </p>

          {!showRevoke ? (

            <button
              type="button"
              className="as-danger-outline"
              disabled={Boolean(busy)}
              onClick={() => {
                clearMessages();
                setShowRevoke(true);
              }}
            >
              <LogOut size={16} />
              Logout All Devices
            </button>

          ) : (

            <div className="as-confirm-revoke">

              <PasswordField
                id="as-revoke-password"
                label="Confirm Current Password"
                value={revokePassword}
                onChange={setRevokePassword}
                disabled={Boolean(busy)}
                autoComplete="current-password"
              />

              <div className="as-actions">

                <button
                  type="button"
                  className="as-secondary"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setShowRevoke(false);
                    setRevokePassword("");
                    clearMessages();
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="as-danger"
                  disabled={!canRevoke}
                  onClick={submitRevoke}
                >

                  {busy === "revoke"
                    ? <LoaderCircle size={16} className="ap-spin" />
                    : <LogOut size={16} />}

                  {busy === "revoke"
                    ? "Revoking..."
                    : "Confirm Logout All"}

                </button>

              </div>

            </div>

          )}

        </div>

      </div>

      <p className="as-footnote">
        Individual device tracking is not enabled.
        Session revocation applies to all issued login tokens.
      </p>

    </section>

  );

}

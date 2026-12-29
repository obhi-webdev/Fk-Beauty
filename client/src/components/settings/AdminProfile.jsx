import { useState } from "react";

import {
  UserRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Save,
  RotateCcw,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

import "../../styles/admin-profile.css";

export default function AdminProfile() {

  const { admin, updateProfile } = useAuth();

  const [name, setName] = useState(admin?.name || "");
  const [email, setEmail] = useState(admin?.email || "");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  const emailChanged =
    normalizedEmail !== admin?.email;

  const dirty =
    normalizedName !== admin?.name ||
    emailChanged;

  const validEmail =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      normalizedEmail
    );

  const passwordBytes =
    new TextEncoder().encode(password).length;

  const canSave =
    dirty &&
    normalizedName.length >= 2 &&
    normalizedName.length <= 100 &&
    validEmail &&
    normalizedEmail.length <= 254 &&
    passwordBytes > 0 &&
    passwordBytes <= 72 &&
    !saving;

  const initials = (admin?.name || "Admin")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0]?.toUpperCase())
    .join("");

  function reset() {

    setName(admin?.name || "");
    setEmail(admin?.email || "");
    setPassword("");
    setShowPassword(false);
    setError("");
    setMessage("");

  }

  async function saveProfile() {

    if (!canSave) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {

      const updated = await updateProfile({

        name: normalizedName,
        email: normalizedEmail,
        currentPassword: password,

      });

      setName(updated.name);
      setEmail(updated.email);
      setPassword("");
      setShowPassword(false);

      setMessage(
        emailChanged
          ? "Profile updated. Other login sessions have been revoked."
          : "Your profile has been updated successfully."
      );

    } catch (err) {

      setError(
        err.response?.status === 429
          ? "Too many attempts. Please try again after 15 minutes."
          : err.response?.data?.message ||
            "Unable to update your profile."
      );

      setPassword("");
      setShowPassword(false);

    } finally {

      setSaving(false);

    }

  }

  return (

    <section
      className="ap-profile"
      aria-busy={saving}
    >

      <div className="ap-identity">

        <div className="ap-avatar">
          {initials || <UserRound size={28} />}
        </div>

        <div className="ap-identity-details">

          <h3>{admin?.name}</h3>

          <p>{admin?.email}</p>

          <span className="ap-role">
            <ShieldCheck size={13} />
            Super Administrator
          </span>

        </div>

      </div>

      <div className="ap-divider" />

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

      <div className="ap-fields">

        <label className="ap-field">

          <span>Full Name</span>

          <input
            type="text"
            autoComplete="name"
            value={name}
            maxLength={100}
            disabled={saving}
            onChange={event => {
              setName(event.target.value);
              setMessage("");
            }}
          />

        </label>

        <label className="ap-field">

          <span>Login Email Address</span>

          <input
            type="email"
            autoComplete="email"
            value={email}
            maxLength={254}
            disabled={saving}
            onChange={event => {
              setEmail(event.target.value);
              setMessage("");
            }}
          />

        </label>

        <label className="ap-field">

          <span>Account Role</span>

          <input
            value="Super Administrator"
            readOnly
          />

        </label>

        <label className="ap-field">

          <span>Last Login</span>

          <input
            readOnly
            value={
              admin?.lastLoginAt
                ? new Date(admin.lastLoginAt)
                    .toLocaleString("en-BD", {
                      timeZone: "Asia/Dhaka",
                    })
                : "Not available"
            }
          />

        </label>

        <div className="ap-field ap-full">

          <label htmlFor="ap-current-password">
            Current Password
          </label>

          <div className="ap-password">

            <input
              id="ap-current-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your current password"
              value={password}
              disabled={saving}
              onChange={event =>
                setPassword(event.target.value)
              }
              onKeyDown={event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  saveProfile();
                }
              }}
            />

            <button
              type="button"
              disabled={saving}
              aria-label={
                showPassword
                  ? "Hide password"
                  : "Show password"
              }
              onClick={() =>
                setShowPassword(value => !value)
              }
            >

              {showPassword
                ? <EyeOff size={18} />
                : <Eye size={18} />}

            </button>

          </div>

          <small>
            Your current password is required to update
            account information.
          </small>

        </div>

      </div>

      {emailChanged && (

        <div className="ap-notice">

          <Info size={17} />

          <span>
            Changing your login email will revoke other
            active sessions. Use your new email the next
            time you sign in.
          </span>

        </div>

      )}

      <div className="ap-footer">

        <span className={dirty ? "ap-dirty" : ""}>

          {dirty
            ? "Unsaved profile changes"
            : "Profile is up to date"}

        </span>

        <div className="ap-actions">

          <button
            type="button"
            className="ap-reset"
            disabled={saving || (!dirty && !password)}
            onClick={reset}
          >

            <RotateCcw size={15} />
            Reset

          </button>

          <button
            type="button"
            className="ap-save"
            disabled={!canSave}
            onClick={saveProfile}
          >

            {saving
              ? <LoaderCircle size={16} className="ap-spin" />
              : <Save size={16} />}

            {saving ? "Updating..." : "Update Profile"}

          </button>

        </div>

      </div>

    </section>

  );

}

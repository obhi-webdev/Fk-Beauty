import { useEffect, useState } from "react";

import {
  ShieldCheck,
  LockKeyhole,
  LoaderCircle,
  Save,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { trackingApi } from "../../services/tracking";

const eventOptions = [
  ["pageView", "PageView", "Landing page loaded"],
  ["viewContent", "ViewContent", "Product content viewed"],
  ["initiateCheckout", "InitiateCheckout", "Checkout started"],
  ["purchase", "Purchase", "Order successfully placed"],
];

export default function TrackingSettings(props) {
  return (
    <TrackingSettingsContent
      key={props.pageId}
      {...props}
    />
  );
}

function TrackingSettingsContent({
  pageId,
  pixelId,
  trackingEnabled,
  disabled = false,
}) {
  const [config, setConfig] = useState(null);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [removeToken, setRemoveToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    trackingApi.get(pageId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setConfig(data);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Unable to load tracking settings"
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [pageId]);

  function update(key, value) {
    setConfig(previous => ({
      ...previous,
      [key]: value,
    }));

    setMessage("");
  }

  const validPixel = /^\d{5,30}$/.test(pixelId || "");

  const matchingToken =
    config?.hasAccessToken &&
    config?.pixelId === pixelId &&
    !removeToken;

  async function save() {
    if (saving || disabled || !config) return;

    setError("");
    setMessage("");

    if (!validPixel) {
      setError("Enter and save a valid Meta Pixel ID first.");
      return;
    }

    if (
      config.capiEnabled &&
      !matchingToken &&
      !token.trim()
    ) {
      setError("CAPI access token is required.");
      return;
    }

    if (
      config.testMode &&
      !config.testEventCode.trim()
    ) {
      setError("Enter a Meta Test Event Code.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        pixelId,
        capiEnabled: config.capiEnabled,
        trackingMode:
          config.trackingMode || "consent_first",

        testMode: config.testMode,
        testEventCode: config.testEventCode,
        events: config.events,
      };

      if (removeToken) {
        payload.removeToken = true;
      } else if (token.trim()) {
        payload.accessToken = token.trim();
      }

      const result = await trackingApi.save(
        pageId,
        payload
      );

      setConfig(result);
      setToken("");
      setShowToken(false);
      setRemoveToken(false);
      setMessage("Tracking configuration saved.");

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save tracking configuration"
      );

    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="ms-tracking-loading">
        <LoaderCircle className="ms-spinner" size={20} />
        Loading tracking configuration...
      </div>
    );
  }

  if (!config) {
    return (
      <div className="ms-tracking-error" role="alert">
        {error}
      </div>
    );
  }

  return (
    <section className="ms-tracking-panel">

      <header className="ms-tracking-header">
        <div className="ms-tracking-icon">
          <ShieldCheck size={23} />
        </div>

        <div>
          <h3>Conversions API</h3>
          <p>Secure server-side tracking configuration</p>
        </div>
      </header>

      <div className="ms-tracking-notice">
        <strong>Pixel ID: {pixelId || "Not configured"}</strong>

        <span>
          Tracking master switch:
          {" "}
          {trackingEnabled ? "Enabled" : "Disabled"}
        </span>

        <small>
          Save the landing page Pixel ID before
          saving this configuration.
        </small>
      </div>

      <fieldset disabled={disabled || saving}>

        <label className="ms-tracking-switch">
          <div>
            <strong>Enable CAPI</strong>
            <small>Server-side conversion events</small>
          </div>

          <input
            type="checkbox"
            checked={config.capiEnabled}
            onChange={e =>
              update("capiEnabled", e.target.checked)
            }
          />
        </label>

        <div className="ms-tracking-field">
          <label htmlFor="capi-token">
            CAPI Access Token
          </label>

          <div className="ms-tracking-token">

            <input
              id="capi-token"
              type={showToken ? "text" : "password"}
              value={token}
              disabled={removeToken}
              autoComplete="off"
              spellCheck={false}
              maxLength={4096}
              placeholder={
                matchingToken
                  ? "Token configured — enter to replace"
                  : "Enter access token"
              }
              onChange={e => setToken(e.target.value)}
            />

            <button
              type="button"
              aria-label={
                showToken ? "Hide token" : "Show token"
              }
              onClick={() => setShowToken(!showToken)}
            >
              {showToken
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>

          </div>

          <div className="ms-tracking-security">
            <LockKeyhole size={14} />

            {matchingToken
              ? "Encrypted token configured"
              : "Token will be encrypted before storage"}
          </div>

          {config.hasAccessToken && (
            <label className="ms-tracking-remove">
              <input
                type="checkbox"
                checked={removeToken}
                onChange={e => {
                  const checked = e.target.checked;

                  setRemoveToken(checked);

                  if (checked) {
                    setToken("");
                    update("capiEnabled", false);
                  }
                }}
              />

              Remove stored access token
            </label>
          )}

        </div>

        <label className="ms-tracking-switch">
          <div>
            <strong>Test Mode</strong>
            <small>Configure Meta Test Events</small>
          </div>

          <input
            type="checkbox"
            checked={config.testMode}
            onChange={e =>
              update("testMode", e.target.checked)
            }
          />
        </label>

        <div className="ms-tracking-field">

          <label htmlFor="tracking-mode">
            Tracking Mode
          </label>

          <select
            id="tracking-mode"
            value={config.trackingMode || "consent_first"}
            disabled={disabled}
            onChange={e =>
              update("trackingMode", e.target.value)
            }
          >
            <option value="consent_first">
              Consent First
            </option>
            <option value="direct_authorized">
              Direct Tracking (Authorized)
            </option>
          </select>

          <small className="ms-tracking-mode-help">
            {config.trackingMode === "direct_authorized"
              ? "Compact footer settings. Automatic tracking for authorized visitors."
              : "Show the visitor consent controls."}
          </small>

        </div>

        {config.testMode && (
          <div className="ms-tracking-field">

            <label htmlFor="test-event-code">
              Test Event Code
            </label>

            <input
              id="test-event-code"
              value={config.testEventCode}
              maxLength={100}
              placeholder="TEST12345"
              onChange={e =>
                update("testEventCode", e.target.value)
              }
            />

          </div>
        )}

        <div className="ms-tracking-events">

          <h4>Event Configuration</h4>

          {eventOptions.map(([key, label, description]) => (
            <label
              className="ms-tracking-event"
              key={key}
            >

              <input
                type="checkbox"
                checked={Boolean(config.events?.[key])}
                onChange={e =>
                  update("events", {
                    ...config.events,
                    [key]: e.target.checked,
                  })
                }
              />

              <div>
                <strong>{label}</strong>
                <small>{description}</small>
              </div>

            </label>
          ))}

        </div>

        {error && (
          <div className="ms-tracking-error" role="alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {message && (
          <div className="ms-tracking-success" role="status">
            <CheckCircle2 size={17} />
            {message}
          </div>
        )}

        <button
          type="button"
          className="ms-tracking-save"
          disabled={saving || disabled || !validPixel}
          onClick={save}
        >
          {saving
            ? <LoaderCircle className="ms-spinner" size={18} />
            : <Save size={18} />}

          {saving
            ? "Saving..."
            : "Save Tracking Configuration"}
        </button>

      </fieldset>

      <p className="ms-tracking-footnote">
        Server-side delivery requires an enabled CAPI worker and valid Meta configuration.
      </p>

    </section>
  );
}

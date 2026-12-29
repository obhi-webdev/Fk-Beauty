import AdminSecurity from "../../components/settings/AdminSecurity";
import AdminProfile from "../../components/settings/AdminProfile";
import MediaPicker from "../../components/media/MediaPicker";
import { useEffect, useState } from "react";

import {
  Building2,
  Truck,
  Palette,
  ShoppingBag,
  UserRound,
  ShieldCheck,
  Save,
  RotateCcw,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  Settings,
} from "lucide-react";

import { settingsApi } from "../../services/settings";
import "../../styles/workspace-settings.css";

const tabs = [
  {
    id: "business",
    label: "Business",
    icon: Building2,
    description: "Business identity and contact information",
  },
  {
    id: "delivery",
    label: "Delivery",
    icon: Truck,
    description: "Default delivery charges",
  },
  {
    id: "design",
    label: "Design",
    icon: Palette,
    description: "Default landing page appearance",
  },
  {
    id: "orderForm",
    label: "Order Form",
    icon: ShoppingBag,
    description: "Default checkout configuration",
  },
  {
    id: "profile",
    label: "Profile",
    icon: UserRound,
    description: "Administrator profile",
  },
  {
    id: "security",
    label: "Security",
    icon: ShieldCheck,
    description: "Password and session management",
  },
];

function Field({ label, hint, children }) {
  return (
    <label className="ws-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="ws-toggle">
      <div>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </div>

      <input
        type="checkbox"
        checked={checked}
        onChange={event => onChange(event.target.checked)}
      />
    </label>
  );
}

function safeImage(value) {
  try {
    const url = new URL(value);

    return url.protocol === "https:"
      && !url.username
      && !url.password
      ? url.href
      : "";

  } catch {
    return "";
  }
}

export default function WorkspaceSettings({ admin }) {

  const [tab, setTab] = useState("business");
  const [logoPickerOpen, setLogoPickerOpen] = useState(false);
  const [config, setConfig] = useState(null);
  const [original, setOriginal] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);

  const dirty = Boolean(
    config &&
    original &&
    JSON.stringify(config) !== JSON.stringify(original)
  );

  useEffect(() => {

    const controller = new AbortController();

    settingsApi.get(controller.signal)
      .then(data => {

        if (controller.signal.aborted) return;

        setConfig(data.configuration);
        setOriginal(structuredClone(data.configuration));
        setUpdatedAt(data.updatedAt);

      })
      .catch(err => {

        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
          "Unable to load workspace settings."
        );

      })
      .finally(() => {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      });

    return () => controller.abort();

  }, [reload]);

  useEffect(() => {

    if (!dirty) return;

    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      beforeUnload
    );

    return () => window.removeEventListener(
      "beforeunload",
      beforeUnload
    );

  }, [dirty]);

  function update(group, key, value) {

    setConfig(current => ({
      ...current,
      [group]: {
        ...current[group],
        [key]: value,
      },
    }));

    setMessage("");
    setError("");
  }

  function textInput(group, key, label, options = {}) {

    return (
      <Field label={label} hint={options.hint}>
        <input
          type={options.type || "text"}
          value={config[group][key]}
          maxLength={options.maxLength}
          placeholder={options.placeholder}
          required={options.required}
          onChange={event =>
            update(group, key, event.target.value)
          }
        />
      </Field>
    );
  }

  function numberInput(group, key, label, max, min = 0, step = 1) {

    return (
      <Field label={label}>
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          required
          value={config[group][key]}
          onChange={event =>
            update(
              group,
              key,
              event.target.value === ""
                ? ""
                : Number(event.target.value)
            )
          }
        />
      </Field>
    );
  }

  function toggle(group, key, label, description) {

    return (
      <Toggle
        label={label}
        description={description}
        checked={config[group][key]}
        onChange={value =>
          update(group, key, value)
        }
      />
    );
  }

  async function save(event) {

    event.preventDefault();

    if (saving || !dirty) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {

      const data = await settingsApi.save(config);

      setConfig(data.configuration);
      setOriginal(structuredClone(data.configuration));
      setUpdatedAt(data.updatedAt);

      setMessage("Workspace settings saved successfully.");

    } catch (err) {

      const issue = err.response?.data?.errors?.[0];

      setError(
        issue
          ? `${issue.field}: ${issue.message}`
          : err.response?.data?.message ||
            "Unable to save settings."
      );

    } finally {

      setSaving(false);

    }
  }

  function reset() {

    if (!original || saving) return;

    setConfig(structuredClone(original));
    setError("");
    setMessage("");
  }

  function retry() {

    setLoading(true);
    setError("");
    setReload(value => value + 1);
  }

  const activeTab = tabs.find(item => item.id === tab);

  return (
    <section className="ws-page">

      <header className="ws-heading">
        <div className="ws-heading-icon">
          <Settings size={25} />
        </div>

        <div>
          <h1>Workspace Settings</h1>
          <p>
            Manage your business and default page configuration.
          </p>
        </div>
      </header>

      {loading && (
        <div className="ws-state" role="status">
          <LoaderCircle size={28} className="ms-spinner" />
          Loading workspace settings...
        </div>
      )}

      {!loading && !config && (
        <div className="ws-state" role="alert">
          <AlertCircle size={26} />
          <span>{error}</span>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {config && !loading && (
        <div className="ws-layout">

          <nav className="ws-navigation"
            aria-label="Settings sections">

            {tabs.map(item => (
              <button
                type="button"
                key={item.id}
                className={tab === item.id ? "active" : ""}
                aria-current={tab === item.id ? "page" : undefined}
                disabled={saving}
                onClick={() => setTab(item.id)}
              >
                <item.icon size={19} />

                <div>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </div>
              </button>
            ))}

          </nav>

          <form className="ws-panel" onSubmit={event => {
            if (tab === "profile" || tab === "security") {
              event.preventDefault();
              return;
            }

            save(event);
          }}>

            <header className="ws-panel-heading">
              <h2>{activeTab.label} Settings</h2>
              <p>{activeTab.description}</p>
            </header>

            {error && (
              <div className="ws-alert error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div className="ws-alert success" role="status">
                <CheckCircle2 size={18} />
                <span>{message}</span>
              </div>
            )}

            <fieldset disabled={saving}>

              {tab === "business" && (
                <>

                  <div className="ws-logo-section">

                    <div className="ws-logo-preview">
                      {safeImage(config.business.logoUrl) ? (
                        <img
                          src={safeImage(config.business.logoUrl)}
                          alt="Business logo"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ImagePlus size={28} />
                      )}
                    </div>

                    <div>
                      <strong>Business Logo</strong>
                      <small>
                        Enter an HTTPS image URL.
                      </small>

                      <button
                        type="button"
                        className="ws-logo-picker"
                        onClick={() => setLogoPickerOpen(true)}
                      >
                        <ImagePlus size={16} />
                        Select or Upload Logo
                      </button>

                      {config.business.logoUrl && (
                        <button
                          type="button"
                          className="ws-text-button"
                          onClick={() =>
                            update("business", "logoUrl", "")
                          }
                        >
                          Remove logo
                        </button>
                      )}
                    </div>

                  </div>

                  {textInput("business", "logoUrl", "Logo URL", {
                    type: "url",
                    maxLength: 2048,
                    placeholder: "https://...",
                  })}

                  {textInput("business", "name", "Business Name", {
                    maxLength: 150,
                    required: true,
                  })}

                  <div className="ws-grid">

                    {textInput("business", "email", "Business Email", {
                      type: "email",
                      maxLength: 254,
                    })}

                    {textInput("business", "phone", "Contact Number", {
                      type: "tel",
                      maxLength: 30,
                    })}

                  </div>

                  {textInput("business", "whatsapp", "WhatsApp Number", {
                    type: "tel",
                    maxLength: 30,
                  })}

                  <Field label="Business Address">
                    <textarea
                      rows={4}
                      maxLength={500}
                      value={config.business.address}
                      onChange={event =>
                        update(
                          "business",
                          "address",
                          event.target.value
                        )
                      }
                    />
                  </Field>

                </>
              )}

              {tab === "delivery" && (
                <>

                  <div className="ws-grid">

                    {numberInput(
                      "delivery",
                      "insideDhaka",
                      "Inside Dhaka (BDT)",
                      10000,
                      0,
                      0.01
                    )}

                    {numberInput(
                      "delivery",
                      "outsideDhaka",
                      "Outside Dhaka (BDT)",
                      10000,
                      0,
                      0.01
                    )}

                  </div>

                  {toggle(
                    "delivery",
                    "freeDelivery",
                    "Free Delivery",
                    "Enable free delivery on newly created pages."
                  )}

                  <div className="ws-delivery-preview">

                    <strong>Delivery Charge Preview</strong>

                    <div>
                      <span>Inside Dhaka</span>
                      <strong>
                        ৳{config.delivery.freeDelivery
                          ? 0
                          : config.delivery.insideDhaka}
                      </strong>
                    </div>

                    <div>
                      <span>Outside Dhaka</span>
                      <strong>
                        ৳{config.delivery.freeDelivery
                          ? 0
                          : config.delivery.outsideDhaka}
                      </strong>
                    </div>

                  </div>

                </>
              )}

              {tab === "design" && (
                <>

                  <div className="ws-color-grid">

                    {[
                      ["primaryColor", "Primary Color"],
                      ["secondaryColor", "Secondary Color"],
                      ["backgroundColor", "Background Color"],
                    ].map(([key, label]) => (
                      <Field key={key} label={label}>

                        <div className="ws-color-control">
                          <input
                            type="color"
                            value={config.design[key]}
                            onChange={event =>
                              update(
                                "design",
                                key,
                                event.target.value
                              )
                            }
                          />
                          <span>{config.design[key]}</span>
                        </div>

                      </Field>
                    ))}

                  </div>

                  <Field label="Typography">

                    <select
                      value={config.design.fontFamily}
                      onChange={event =>
                        update(
                          "design",
                          "fontFamily",
                          event.target.value
                        )
                      }
                    >
                      {[
                        "Hind Siliguri",
                        "Inter",
                        "Noto Sans Bengali",
                        "Poppins",
                      ].map(font => (
                        <option key={font}>{font}</option>
                      ))}
                    </select>

                  </Field>

                  <Field label="Default Template">

                    <select
                      value={config.design.template}
                      onChange={event =>
                        update(
                          "design",
                          "template",
                          event.target.value
                        )
                      }
                    >
                      <option value="modern">Modern</option>
                      <option value="classic">Classic</option>
                      <option value="minimal">Minimal</option>
                    </select>

                  </Field>

                  {textInput("design", "buttonText", "Order Button Text", {
                    maxLength: 100,
                    required: true,
                  })}

                  {toggle(
                    "design",
                    "stickyOrderButton",
                    "Sticky Order Button",
                    "Show the sticky order action on supported layouts."
                  )}

                  <div
                    className="ws-design-preview"
                    style={{
                      backgroundColor: config.design.backgroundColor,
                      color: config.design.secondaryColor,
                      fontFamily: config.design.fontFamily,
                    }}
                  >
                    <small>DESIGN PREVIEW</small>

                    <h3>আপনার প্রোডাক্টের নাম</h3>

                    <p>Landing page preview</p>

                    <span
                      style={{
                        backgroundColor: config.design.primaryColor,
                      }}
                    >
                      {config.design.buttonText}
                    </span>

                  </div>

                </>
              )}

              {tab === "orderForm" && (
                <>

                  {toggle(
                    "orderForm",
                    "enabled",
                    "Enable Order Form",
                    "Enable checkout on newly created pages."
                  )}

                  {textInput("orderForm", "heading", "Order Form Heading", {
                    maxLength: 200,
                    required: true,
                  })}

                  {toggle(
                    "orderForm",
                    "allowQuantity",
                    "Quantity Selection",
                    "Allow customers to select product quantity."
                  )}

                  {numberInput(
                    "orderForm",
                    "maxQuantity",
                    "Maximum Order Quantity",
                    100,
                    1
                  )}

                  {toggle(
                    "orderForm",
                    "requireAddress",
                    "Require Customer Address",
                    "Require an address before submitting an order."
                  )}

                  <Field label="Payment Method">
                    <input
                      value="Cash on Delivery"
                      readOnly
                    />
                  </Field>

                </>
              )}

              {tab === "profile" && (
                <AdminProfile key={admin?.id} />
              )}

              {tab === "security" && (
                <AdminSecurity key={admin?.id} />
              )}

            </fieldset>

            {tab !== "profile" && tab !== "security" && (
            <footer className="ws-footer">

              <div>
                <strong className={dirty ? "ws-unsaved" : ""}>
                  {dirty ? "Unsaved changes" : "No unsaved changes"}
                </strong>

                <small>
                  {updatedAt
                    ? `Last saved: ${new Date(updatedAt)
                        .toLocaleString("en-BD", {
                          timeZone: "Asia/Dhaka",
                        })}`
                    : "Using default configuration"}
                </small>
              </div>

              <div className="ws-footer-actions">

                <button
                  type="button"
                  className="ws-reset"
                  disabled={!dirty || saving}
                  onClick={reset}
                >
                  <RotateCcw size={16} />
                  Reset
                </button>

                <button
                  type="submit"
                  className="ws-save"
                  disabled={!dirty || saving}
                >
                  {saving
                    ? <LoaderCircle size={16} className="ms-spinner" />
                    : <Save size={16} />}

                  {saving ? "Saving..." : "Save Changes"}
                </button>

              </div>

            </footer>
            )}

          </form>

        </div>
      )}

      {logoPickerOpen && (
        <MediaPicker
          onClose={() => setLogoPickerOpen(false)}
          onSelect={item => {
            if (
              item.type !== "image" ||
              !safeImage(item.url)
            ) {
              setLogoPickerOpen(false);
              setError("Please select a valid image.");
              return;
            }

            update("business", "logoUrl", item.url);
            setLogoPickerOpen(false);
          }}
        />
      )}

      <div className="ws-note">
        Default configuration applies only to newly created landing
        pages. Existing pages retain their own settings.
      </div>

    </section>
  );
}

import TrackingSettings from "../../components/builder/TrackingSettings";
import "../../styles/tracking.css";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
  ArrowLeft,
  Save,
  Monitor,
  Smartphone,
  Settings,
  Package,
  Image,
  Layers3,
  Palette,
  Truck,
  ClipboardList,
  ChartNoAxesCombined,
  Phone,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  LoaderCircle,
} from "lucide-react";

import { landingPages } from "../../services/landingPages";

import {
  Field,
  TextArea,
  SelectField,
  Toggle,
} from "../../components/builder/EditorFields";

import MediaEditor from "../../components/builder/MediaEditor";
import LandingPreview from "../../components/builder/LandingPreview";

const tabs = [
  ["general", "General Information", Settings],
  ["product", "Product & Pricing", Package],
  ["media", "Images & Videos", Image],
  ["sections", "Content Sections", Layers3],
  ["design", "Design & Colors", Palette],
  ["delivery", "Delivery Settings", Truck],
  ["orderForm", "Order Form", ClipboardList],
  ["tracking", "SEO & Tracking", ChartNoAxesCombined],
  ["contact", "Contact Information", Phone],
];

function cleanMedia(media = []) {
  return media.map(({ type, url, alt }) => ({
    type,
    url: url.trim(),
    alt: alt || "",
  }));
}

function createPayload(page) {
  return {
    title: page.title,
    slug: page.slug,

    product: {
      ...page.product,
      media: cleanMedia(page.product.media),
    },

    sections: page.sections.map(section => ({
      type: section.type,
      title: section.title || "",
      description: section.description || "",
      enabled: section.enabled !== false,
      media: cleanMedia(section.media),
      items: (section.items || []).map(item => ({
        title: item.title || "",
        description: item.description || "",
      })),
    })),

    design: page.design,
    delivery: page.delivery,
    orderForm: page.orderForm,
    tracking: page.tracking,
    seo: page.seo,
    contact: page.contact,
  };
}

export default function LandingPageEditor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [page, setPage] = useState(null);
  const [tab, setTab] = useState("general");
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    queueMicrotask(() => {
      if (!active) return;

      setLoading(true);
      setError("");
      setPage(null);
    });

    landingPages.get(id)
      .then(data => {
        if (active) {
          setPage(data);
          setDirty(false);
        }
      })
      .catch(err => {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load landing page"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!dirty) return;

    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", beforeUnload);

    return () => window.removeEventListener(
      "beforeunload",
      beforeUnload
    );
  }, [dirty]);

  function change(group, key, value) {
    setPage(current => group
      ? {
          ...current,
          [group]: {
            ...current[group],
            [key]: value,
          },
        }
      : {
          ...current,
          [key]: value,
        }
    );

    setDirty(true);
    setNotice("");
  }

  function changeSections(sections) {
    change(null, "sections", sections);
  }

  function updateSection(index, key, value) {
    changeSections(page.sections.map((section, i) =>
      i === index
        ? { ...section, [key]: value }
        : section
    ));
  }

  function moveSection(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= page.sections.length) return;

    const sections = [...page.sections];

    [sections[index], sections[target]] =
      [sections[target], sections[index]];

    changeSections(sections);
  }

  async function save() {
    if (saving || !dirty) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const updated = await landingPages.update(
        id,
        createPayload(page)
      );

      setPage(updated);
      setDirty(false);
      setNotice("All changes saved successfully");

    } catch (err) {
      const data = err.response?.data;

      setError(
        data?.errors?.map(item =>
          `${item.field}: ${item.message}`
        ).join(" | ")
        || data?.message
        || "Unable to save changes"
      );
    } finally {
      setSaving(false);
    }
  }

  function back() {
    if (
      dirty &&
      !window.confirm("Discard unsaved changes?")
    ) return;

    navigate("/admin/pages");
  }

  if (loading) {
    return (
      <div className="ms-loading">
        <LoaderCircle className="ms-spinner" />
        Loading editor...
      </div>
    );
  }

  if (!page || page.status === "archived") {
    return (
      <div className="ms-empty-card">
        <h2>{error || "Restore this page before editing"}</h2>
        <button className="ms-primary-btn" onClick={back}>
          Back to Landing Pages
        </button>
      </div>
    );
  }

  const field = (group, key, label, props = {}) => (
    <Field
      label={label}
      value={group ? page[group][key] : page[key]}
      onChange={value => change(group, key, value)}
      {...props}
    />
  );

  const area = (group, key, label, props = {}) => (
    <TextArea
      label={label}
      value={page[group][key]}
      onChange={value => change(group, key, value)}
      {...props}
    />
  );

  const toggle = (group, key, label) => (
    <Toggle
      label={label}
      checked={page[group][key]}
      onChange={value => change(group, key, value)}
    />
  );

  return (
    <main className="ms-builder">

      <header className="ms-builder-header">

        <button
          className="ms-icon-btn"
          onClick={back}
          disabled={saving}
          aria-label="Back to landing pages"
        >
          <ArrowLeft size={22} />
        </button>

        <div className="ms-builder-title">
          <strong>{page.title}</strong>
          <small>
            {dirty ? "Unsaved changes" : page.status}
          </small>
        </div>

        <div className="ms-device-switch">
          <button
            className={!mobile ? "active" : ""}
            onClick={() => setMobile(false)}
            aria-label="Desktop preview"
          >
            <Monitor size={19} />
          </button>

          <button
            className={mobile ? "active" : ""}
            onClick={() => setMobile(true)}
            aria-label="Mobile preview"
          >
            <Smartphone size={19} />
          </button>
        </div>

        <button
          className="ms-primary-btn"
          disabled={saving || !dirty}
          onClick={save}
        >
          {saving
            ? <LoaderCircle size={17} className="ms-spinner" />
            : <Save size={17} />}

          {saving ? "Saving..." : "Save Changes"}
        </button>

      </header>

      {error && <div className="ms-error">{error}</div>}
      {notice && <div className="ms-notice">{notice}</div>}

      <div className="ms-builder-layout">

        <nav className="ms-builder-nav">

          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}

        </nav>

        <fieldset
          className="ms-builder-settings"
          disabled={saving}
        >

          <h2>{tabs.find(item => item[0] === tab)[1]}</h2>

          {tab === "general" && <>
            {field(null, "title", "Page Name", {
              maxLength: 200,
            })}

            {field(null, "slug", "Page URL Slug", {
              maxLength: 100,
              disabled: page.status === "published",
            })}

            <div className="ms-url-preview">
              {window.location.origin}/{page.slug}
            </div>
          </>}

          {tab === "product" && <>
            {field("product", "name", "Product Name", {
              maxLength: 250,
            })}

            {field("product", "sku", "Product SKU", {
              maxLength: 100,
            })}

            {field("product", "headline", "Main Headline", {
              maxLength: 300,
            })}

            {area("product", "description", "Description")}

            {field("product", "regularPrice", "Regular Price (BDT)", {
              type: "number",
              min: 0,
              max: 10000000,
              step: "0.01",
            })}

            {field("product", "salePrice", "Sale Price (BDT)", {
              type: "number",
              min: 0,
              max: 10000000,
              step: "0.01",
            })}
          </>}

          {tab === "media" && (
            <MediaEditor
              media={page.product.media}
              onChange={value => change("product", "media", value)}
            />
          )}

          {tab === "sections" && <>

            {page.sections.map((section, index) => (
              <div className="ms-media-item" key={index}>

                <div className="ms-editor-row">
                  <strong>Section {index + 1}</strong>

                  <div className="ms-editor-row">
                    <button
                      className="ms-icon-btn"
                      disabled={index === 0}
                      onClick={() => moveSection(index, -1)}
                      aria-label="Move section up"
                    >
                      <ArrowUp size={16} />
                    </button>

                    <button
                      className="ms-icon-btn"
                      disabled={index === page.sections.length - 1}
                      onClick={() => moveSection(index, 1)}
                      aria-label="Move section down"
                    >
                      <ArrowDown size={16} />
                    </button>

                    <button
                      className="ms-icon-btn"
                      aria-label="Remove section"
                      onClick={() => changeSections(
                        page.sections.filter((_, i) => i !== index)
                      )}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <SelectField
                  label="Section Type"
                  value={section.type}
                  options={[
                    "text", "image", "video", "features",
                    "testimonial", "faq", "cta",
                  ]}
                  onChange={value =>
                    updateSection(index, "type", value)}
                />

                <Field
                  label="Section Title"
                  value={section.title}
                  maxLength={250}
                  onChange={value =>
                    updateSection(index, "title", value)}
                />

                <TextArea
                  label="Section Description"
                  value={section.description}
                  onChange={value =>
                    updateSection(index, "description", value)}
                />

                <Toggle
                  label="Show Section"
                  checked={section.enabled}
                  onChange={value =>
                    updateSection(index, "enabled", value)}
                />

                <MediaEditor
                  limit={10}
                  media={section.media}
                  onChange={value =>
                    updateSection(index, "media", value)}
                />

                {(section.items || []).map((item, i) => (
                  <div className="ms-media-item" key={i}>

                    <Field
                      label="Item Title"
                      value={item.title}
                      maxLength={250}
                      onChange={value => updateSection(
                        index,
                        "items",
                        section.items.map((entry, n) =>
                          n === i
                            ? { ...entry, title: value }
                            : entry
                        )
                      )}
                    />

                    <TextArea
                      label="Item Description"
                      value={item.description}
                      maxLength={3000}
                      onChange={value => updateSection(
                        index,
                        "items",
                        section.items.map((entry, n) =>
                          n === i
                            ? { ...entry, description: value }
                            : entry
                        )
                      )}
                    />

                    <button
                      className="ms-secondary-btn"
                      onClick={() => updateSection(
                        index,
                        "items",
                        section.items.filter((_, n) => n !== i)
                      )}
                    >
                      Remove Item
                    </button>

                  </div>
                ))}

                {["features", "testimonial", "faq"].includes(
                  section.type
                ) && (
                  <button
                    className="ms-secondary-btn"
                    disabled={(section.items || []).length >= 30}
                    onClick={() => updateSection(
                      index,
                      "items",
                      [
                        ...(section.items || []),
                        { title: "", description: "" },
                      ]
                    )}
                  >
                    <Plus size={15} /> Add Item
                  </button>
                )}

              </div>
            ))}

            <button
              className="ms-primary-btn"
              disabled={page.sections.length >= 40}
              onClick={() => changeSections([
                ...page.sections,
                {
                  type: "text",
                  title: "",
                  description: "",
                  enabled: true,
                  media: [],
                  items: [],
                },
              ])}
            >
              <Plus size={17} /> Add Section
            </button>

          </>}

          {tab === "design" && <>
            {field("design", "primaryColor", "Primary Color", {
              type: "color",
            })}

            {field("design", "secondaryColor", "Text Color", {
              type: "color",
            })}

            {field("design", "backgroundColor", "Background Color", {
              type: "color",
            })}

            <SelectField
              label="Font Family"
              value={page.design.fontFamily}
              options={[
                "Hind Siliguri",
                "Inter",
                "Noto Sans Bengali",
                "Poppins",
              ]}
              onChange={value =>
                change("design", "fontFamily", value)}
            />

            <SelectField
              label="Template"
              value={page.design.template}
              options={["classic", "modern", "minimal"]}
              onChange={value =>
                change("design", "template", value)}
            />

            {field("design", "buttonText", "Order Button Text", {
              maxLength: 100,
            })}

            {toggle("design", "stickyOrderButton", "Sticky Order Button")}
          </>}

          {tab === "delivery" && <>
            {field("delivery", "insideDhaka", "Inside Dhaka (BDT)", {
              type: "number",
              min: 0,
              max: 10000,
              step: "0.01",
            })}

            {field("delivery", "outsideDhaka", "Outside Dhaka (BDT)", {
              type: "number",
              min: 0,
              max: 10000,
              step: "0.01",
            })}

            {toggle("delivery", "freeDelivery", "Free Delivery")}
          </>}

          {tab === "orderForm" && <>
            {toggle("orderForm", "enabled", "Enable Order Form")}

            {field("orderForm", "heading", "Order Form Heading", {
              maxLength: 200,
            })}

            {toggle("orderForm", "allowQuantity", "Allow Quantity")}

            {field("orderForm", "maxQuantity", "Maximum Quantity", {
              type: "number",
              min: 1,
              max: 100,
              step: 1,
            })}

            {toggle("orderForm", "requireAddress", "Require Address")}

            <div className="ms-url-preview">
              Payment Method: Cash on Delivery
            </div>
          </>}

          {tab === "tracking" && <>
            {field("seo", "title", "SEO Page Title", {
              maxLength: 200,
            })}

            {area("seo", "description", "Meta Description", {
              maxLength: 500,
              rows: 4,
            })}

            {field("tracking", "metaPixelId", "Meta Pixel ID", {
              maxLength: 30,
            })}


{toggle("tracking", "enabled", "Enable Tracking")}

            <TrackingSettings
              pageId={page._id}
              pixelId={page.tracking?.metaPixelId || ""}
              trackingEnabled={Boolean(page.tracking?.enabled)}
              disabled={page.status === "archived"}
            />

          </>}

          {tab === "contact" && <>
            {field("contact", "logoUrl", "Business Logo URL", {
              type: "url",
              maxLength: 2048,
              placeholder: "https://...",
            })}

            {field("contact", "businessName", "Business Name", {
              maxLength: 150,
            })}

            {field("contact", "phone", "Phone Number", {
              maxLength: 30,
            })}

            {field("contact", "whatsapp", "WhatsApp Number", {
              maxLength: 30,
            })}
          </>}

        </fieldset>

        <section className="ms-builder-preview">

          <div className="ms-preview-label">
            LIVE PREVIEW · {mobile ? "MOBILE" : "DESKTOP"}
          </div>

          <LandingPreview page={page} mobile={mobile} />

        </section>

      </div>

    </main>
  );
}

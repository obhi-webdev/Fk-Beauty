import {
  CheckCircle2,
  Quote,
  ChevronDown,
  ShoppingBag,
} from "lucide-react";

import { safeMediaUrl } from "../../utils/safeMediaUrl";

function SectionMedia({ item }) {
  const url = safeMediaUrl(item.url);

  if (!url) return null;

  return item.type === "video" ? (
    <video
      src={url}
      controls
      preload="none"
      playsInline
    />
  ) : (
    <img
      src={url}
      alt={item.alt || ""}
      loading="lazy"
    />
  );
}

export default function ContentSection({
  section,
  orderEnabled,
  buttonText,
  onOrder,
}) {
  if (section.enabled === false) return null;

  const items = section.items || [];

  return (
    <section
      className={
        `ms-preview-section lp-section-${section.type}`
      }
    >

      {(section.title || section.description) && (
        <div className="lp-section-heading">

          {section.title && (
            <h2>{section.title}</h2>
          )}

          {section.description && (
            <p>{section.description}</p>
          )}

        </div>
      )}

      {!!section.media?.length && (
        <div className="lp-section-media">
          {section.media.map((item, index) => (
            <SectionMedia
              item={item}
              key={index}
            />
          ))}
        </div>
      )}

      {section.type === "features" && (
        <div className="lp-feature-grid">

          {items.map((item, index) => (
            <div
              className="lp-feature-card"
              key={index}
            >
              <div className="lp-feature-icon">
                <CheckCircle2 size={23} />
              </div>

              <strong>{item.title}</strong>
              <p>{item.description}</p>
            </div>
          ))}

        </div>
      )}

      {section.type === "testimonial" && (
        <div className="lp-review-grid">

          {items.map((item, index) => (
            <div
              className="lp-review-card"
              key={index}
            >
              <Quote size={25} />
              <p>{item.description}</p>
              <strong>{item.title}</strong>
            </div>
          ))}

        </div>
      )}

      {section.type === "faq" && (
        <div className="lp-faq-list">

          {items.map((item, index) => (
            <details
              className="lp-faq-item"
              key={index}
            >
              <summary>
                <span>{item.title}</span>
                <ChevronDown size={19} />
              </summary>

              <p>{item.description}</p>
            </details>
          ))}

        </div>
      )}

      {!["features", "testimonial", "faq"].includes(
        section.type
      ) && items.map((item, index) => (
        <div
          className="ms-preview-content-item"
          key={index}
        >
          <strong>{item.title}</strong>
          <p>{item.description}</p>
        </div>
      ))}

      {section.type === "cta" && orderEnabled && (
        <button
          type="button"
          className="ms-preview-cta"
          onClick={onOrder}
        >
          <ShoppingBag size={18} />
          {buttonText}
        </button>
      )}

    </section>
  );
}

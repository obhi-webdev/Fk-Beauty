import { useState } from "react";
import { Image, PlayCircle } from "lucide-react";

import { safeMediaUrl } from "../../utils/safeMediaUrl";

export default function ProductGallery({
  media = [],
  productName = "Product",
}) {
  const [active, setActive] = useState(0);

  const items = media.filter(
    item => safeMediaUrl(item.url)
  );

  const index = Math.min(
    active,
    Math.max(0, items.length - 1)
  );

  const selected = items[index];

  if (!selected) {
    return (
      <div className="ms-preview-placeholder">
        <Image size={42} strokeWidth={1.3} />
        <span>Product Image</span>
      </div>
    );
  }

  return (
    <div className="lp-product-gallery">

      <div className="lp-gallery-main">

        {selected.type === "video" ? (
          <video
            key={selected.url}
            src={safeMediaUrl(selected.url)}
            controls
            preload="metadata"
            playsInline
          />
        ) : (
          <img
            key={selected.url}
            src={safeMediaUrl(selected.url)}
            alt={selected.alt || productName}
            loading="eager"
            fetchPriority="high"
          />
        )}

      </div>

      {items.length > 1 && (
        <div className="lp-gallery-thumbnails">

          {items.map((item, i) => (
            <button
              key={`${item.url}-${i}`}
              type="button"
              className={
                `lp-gallery-thumb ${
                  index === i ? "is-active" : ""
                }`
              }
              aria-label={`View media ${i + 1}`}
              aria-pressed={index === i}
              onClick={() => setActive(i)}
            >
              {item.type === "video" ? (
                <PlayCircle size={24} />
              ) : (
                <img
                  src={safeMediaUrl(item.url)}
                  alt={item.alt || `Product ${i + 1}`}
                  loading="lazy"
                />
              )}
            </button>
          ))}

        </div>
      )}

    </div>
  );
}

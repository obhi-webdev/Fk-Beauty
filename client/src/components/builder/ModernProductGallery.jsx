import { useRef, useState } from "react";
import { Image as ImageIcon, PlayCircle, X, ZoomIn } from "lucide-react";
import { safeMediaUrl } from "../../utils/safeMediaUrl";

export default function ModernProductGallery({
  media = [],
  productName,
  detail = false,
}) {
  const [active, setActive] = useState(0);
  const dialogRef = useRef(null);
  const items = media.filter(item => safeMediaUrl(item.url));
  const index = Math.min(active, Math.max(0, items.length - 1));
  const selected = items[index];

  if (!selected) {
    return (
      <div className="fk-modern-empty-media">
        <ImageIcon size={36} strokeWidth={1.4} aria-hidden="true" />
        <span>পণ্যের ছবি যোগ করুন</span>
      </div>
    );
  }

  const url = safeMediaUrl(selected.url);
  const alt = selected.alt || productName || "পণ্যের ছবি";
  const image = selected.type !== "video";

  return (
    <div className={`fk-modern-gallery${detail ? " is-detail" : ""}`}>
      <div className="fk-modern-gallery-stage">
        {image ? (
          <>
            <button
              type="button"
              className="fk-modern-image-trigger"
              aria-label="ছবি বড় করে দেখুন"
              onClick={() => dialogRef.current?.showModal()}
            >
              <img
                key={url}
                src={url}
                alt={alt}
                loading={detail ? "lazy" : "eager"}
                fetchPriority={detail ? "auto" : "high"}
              />
              <span className="fk-modern-zoom-icon" aria-hidden="true">
                <ZoomIn size={20} />
              </span>
            </button>

            <dialog
              ref={dialogRef}
              className="fk-modern-zoom-dialog"
              aria-label="পণ্যের বড় ছবি"
            >
              <div className="fk-modern-zoom-body">
                <button
                  type="button"
                  className="fk-modern-zoom-close"
                  aria-label="ছবি বন্ধ করুন"
                  onClick={() => dialogRef.current?.close()}
                >
                  <X size={24} aria-hidden="true" />
                </button>
                <img src={url} alt={alt} loading="lazy" />
              </div>
            </dialog>
          </>
        ) : (
          <video
            key={url}
            src={url}
            controls
            preload="metadata"
            playsInline
            aria-label={alt}
          />
        )}
      </div>

      {items.length > 1 && (
        <div className="fk-modern-thumbnails" aria-label="পণ্যের মিডিয়া">
          {items.map((item, i) => (
            <button
              type="button"
              key={`${item.url}-${i}`}
              className={`fk-modern-thumb${index === i ? " is-active" : ""}`}
              aria-pressed={index === i}
              aria-label={`${item.type === "video" ? "ভিডিও" : "ছবি"} ${i + 1}`}
              onClick={() => setActive(i)}
            >
              {item.type === "video" ? (
                <PlayCircle size={27} aria-hidden="true" />
              ) : (
                <img
                  src={safeMediaUrl(item.url)}
                  alt=""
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

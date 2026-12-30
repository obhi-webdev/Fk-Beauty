import { useRef } from "react";
import {
  ArrowDown,
  ArrowRight,
  Banknote,
  CircleHelp,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  ShoppingBag,
  Truck,
} from "lucide-react";

import ContentSection from "./ContentSection";
import ModernProductGallery from "./ModernProductGallery";
import OrderCheckout from "../public/OrderCheckout";
import { safeMediaUrl } from "../../utils/safeMediaUrl";
import "../../styles/modern-storefront.css";

const money = value =>
  Number(value || 0).toLocaleString("bn-BD", {
    maximumFractionDigits: 2,
  });

function readableText(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return "#ffffff";
  const parts = [1, 3, 5].map(start => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = parts[0] * 0.2126 + parts[1] * 0.7152 + parts[2] * 0.0722;
  return luminance > 0.179 ? "#101010" : "#ffffff";
}

function phoneTarget(value) {
  const cleaned = String(value || "").replace(/[\s()-]/g, "");
  return /^\+?[0-9]{7,15}$/.test(cleaned) ? cleaned : "";
}

function whatsappTarget(value) {
  const number = phoneTarget(value);
  if (/^01[3-9][0-9]{8}$/.test(number)) return "88" + number;
  if (/^\+[0-9]{8,15}$/.test(number)) return number.slice(1);
  return /^8801[3-9][0-9]{8}$/.test(number) ? number : "";
}

function sectionHasContent(section, orderEnabled) {
  return section.enabled !== false && Boolean(
    section.title?.trim() ||
    section.description?.trim() ||
    section.media?.some(item => safeMediaUrl(item.url)) ||
    section.items?.some(item => item.title?.trim() || item.description?.trim()) ||
    (section.type === "cta" && orderEnabled)
  );
}

function Brand({ logoUrl, name, footer = false }) {
  return (
    <div className={`fk-modern-brand${footer ? " is-footer" : ""}`}>
      {logoUrl && (
        <img
          key={logoUrl}
          src={logoUrl}
          alt=""
          width={120}
          height={48}
          referrerPolicy="no-referrer"
          onError={event => { event.currentTarget.hidden = true; }}
        />
      )}
      <span>{name}</span>
    </div>
  );
}

function ContactLinks({ contact, publicMode }) {
  const phone = phoneTarget(contact.phone);
  const whatsapp = whatsappTarget(contact.whatsapp);

  return (
    <div className="fk-modern-contact-links">
      {contact.phone && (
        publicMode && phone ? (
          <a href={`tel:${phone}`}>
            <Phone size={17} aria-hidden="true" />
            {contact.phone}
          </a>
        ) : (
          <span><Phone size={17} aria-hidden="true" />{contact.phone}</span>
        )
      )}
      {contact.whatsapp && (
        publicMode && whatsapp ? (
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} aria-hidden="true" />
            {contact.whatsapp}
          </a>
        ) : (
          <span><MessageCircle size={17} aria-hidden="true" />{contact.whatsapp}</span>
        )
      )}
    </div>
  );
}

export default function ModernStorefront({
  page,
  mobile,
  publicMode,
  checkout,
  privacySettings,
  checkoutRef,
  goToOrder,
  logoUrl,
}) {
  const { product, design, delivery, orderForm, contact } = page;
  const productRef = useRef(null);
  const galleryRef = useRef(null);
  const detailRef = useRef(null);
  const featuresRef = useRef(null);
  const faqRef = useRef(null);

  const brand = contact.businessName || page.title;
  const productName = product.name || product.headline || page.title;
  const media = (product.media || []).filter(item => safeMediaUrl(item.url));
  const cover = media.find(item => item.type !== "video") || media[0];
  const showGallery = media.length > 1;
  const sections = (page.sections || []).filter(section =>
    sectionHasContent(section, orderForm.enabled)
  );
  const featureIndex = sections.findIndex(section => section.type === "features");
  const faqIndex = sections.findIndex(section => section.type === "faq");
  const hasContact = Boolean(contact.phone || contact.whatsapp);

  const description = String(product.description || "").trim();
  const longDescription = description.length > 340;
  const shortDescription = longDescription
    ? description.slice(0, 340).replace(/\s+\S*$/, "").trimEnd() + "…"
    : description;

  const saving = product.regularPrice > product.salePrice && product.salePrice > 0
    ? Math.round((product.regularPrice - product.salePrice) * 100) / 100
    : 0;

  const scrollTo = ref => ref.current?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto" : "smooth",
    block: "start",
  });

  function scrollToSection(target) {
    switch (target) {
      case "product":
        scrollTo(productRef);
        break;
      case "gallery":
        scrollTo(galleryRef);
        break;
      case "details":
        scrollTo(detailRef);
        break;
      case "features":
        scrollTo(featuresRef);
        break;
      case "faq":
        scrollTo(faqRef);
        break;
      default:
        break;
    }
  }

  const nav = [
    { text: "পণ্য", target: "product" },
    ...(showGallery ? [{ text: "গ্যালারি", target: "gallery" }] : []),
    ...(longDescription ? [{ text: "বিস্তারিত", target: "details" }] : []),
    ...(featureIndex >= 0 ? [{ text: "বৈশিষ্ট্য", target: "features" }] : []),
    ...(faqIndex >= 0 ? [{ text: "FAQ", target: "faq" }] : []),
  ];

  return (
    <div className="ms-preview-viewport fk-modern-viewport">
      <article
        className={`ms-preview-page fk-modern-storefront template-modern${mobile ? " is-mobile" : ""}${publicMode ? " is-public" : ""}`}
        style={{
          "--lp-primary": design.primaryColor,
          "--lp-secondary": design.secondaryColor,
          "--lp-background": design.backgroundColor,
          "--fk-action-text": readableText(design.primaryColor),
          "--fk-footer-text": readableText(design.secondaryColor),
          background: design.backgroundColor,
          fontFamily: `"${design.fontFamily}", sans-serif`,
        }}
      >
        <header className="fk-modern-header">
          <div className="fk-modern-shell fk-modern-header-inner">
            <Brand logoUrl={logoUrl} name={brand} />
            <nav className="fk-modern-nav" aria-label="পেজের মেনু">
              {nav.map(item => (
                <button key={item.text} type="button" onClick={() => scrollToSection(item.target)}>
                  {item.text}
                </button>
              ))}
            </nav>
            {orderForm.enabled && (
              <button type="button" className="fk-modern-header-order" onClick={goToOrder}>
                <ShoppingBag size={18} aria-hidden="true" />
                অর্ডার করুন
              </button>
            )}
          </div>
        </header>

        <section className="ms-preview-hero fk-modern-hero" ref={productRef}>
          <div className={`fk-modern-shell fk-modern-hero-inner${!cover && publicMode ? " no-cover" : ""}`}>
            {(cover || !publicMode) && (
              <div className="fk-modern-hero-media">
                <ModernProductGallery
                  media={cover ? [cover] : []}
                  productName={productName}
                />
              </div>
            )}

            <div className="ms-preview-product fk-modern-hero-copy">
              <h1>{product.headline || productName}</h1>
              {shortDescription && <p className="fk-modern-intro">{shortDescription}</p>}
              {longDescription && (
                <button
                  type="button"
                  className="fk-modern-text-link"
                  onClick={() => scrollTo(detailRef)}
                >
                  বিস্তারিত পড়ুন <ArrowDown size={16} aria-hidden="true" />
                </button>
              )}

              <div className="fk-modern-price">
                <strong>৳{money(product.salePrice)}</strong>
                {saving > 0 && (
                  <>
                    <del>৳{money(product.regularPrice)}</del>
                    <span className="fk-modern-saving">সাশ্রয় ৳{money(saving)}</span>
                  </>
                )}
              </div>

              {orderForm.enabled && (
                <>
                  <div className="fk-modern-hero-meta">
                    <span><Banknote size={20} aria-hidden="true" /> ক্যাশ অন ডেলিভারি</span>
                    <span>
                      <Truck size={20} aria-hidden="true" />
                      {delivery.freeDelivery ? "ফ্রি ডেলিভারি" : "ঢাকার ভিতরে ও বাইরে ডেলিভারি"}
                    </span>
                  </div>
                  <button
                    className="ms-preview-cta fk-modern-buy"
                    type="button"
                    onClick={goToOrder}
                  >
                    <ShoppingBag size={21} aria-hidden="true" />
                    {design.buttonText}
                    <ArrowRight size={20} aria-hidden="true" />
                  </button>
                </>
              )}
              {showGallery && (
                <button
                  type="button"
                  className="fk-modern-text-link fk-modern-gallery-link"
                  onClick={() => scrollTo(galleryRef)}
                >
                  <ImageIcon size={18} aria-hidden="true" /> সব ছবি ও ভিডিও দেখুন
                </button>
              )}
            </div>
          </div>
        </section>

        {showGallery && (
          <section className="fk-modern-gallery-section" ref={galleryRef}>
            <div className="fk-modern-shell">
              <h2 className="fk-modern-section-title">পণ্যটি কাছ থেকে দেখুন</h2>
              <ModernProductGallery media={media} productName={productName} detail />
            </div>
          </section>
        )}

        {longDescription && (
          <section className="fk-modern-description" ref={detailRef}>
            <div className="fk-modern-shell fk-modern-description-inner">
              <h2>পণ্যের বিস্তারিত</h2>
              <p>{description}</p>
            </div>
          </section>
        )}

        {sections.map((section, index) => (
          <div
            key={section._id || index}
            className={`fk-modern-section-wrap fk-modern-type-${section.type}`}
            ref={index === featureIndex ? featuresRef : index === faqIndex ? faqRef : undefined}
          >
            <ContentSection
              section={section}
              orderEnabled={orderForm.enabled}
              buttonText={design.buttonText}
              onOrder={goToOrder}
            />
          </div>
        ))}

        {orderForm.enabled && (
          <section className="fk-modern-trust-section">
            <div className="fk-modern-shell fk-modern-trust-grid">
              <div className="fk-modern-trust-item">
                <span className="fk-modern-trust-icon"><Banknote size={24} aria-hidden="true" /></span>
                <div>
                  <h3>ক্যাশ অন ডেলিভারি</h3>
                  <p>পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন।</p>
                </div>
              </div>
              <div className="fk-modern-trust-item">
                <span className="fk-modern-trust-icon"><Truck size={24} aria-hidden="true" /></span>
                <div>
                  <h3>ডেলিভারি চার্জ</h3>
                  <p>{delivery.freeDelivery
                    ? "ডেলিভারি সম্পূর্ণ ফ্রি।"
                    : `ঢাকার ভিতরে ৳${money(delivery.insideDhaka)} · বাইরে ৳${money(delivery.outsideDhaka)}`}</p>
                </div>
              </div>
              <div className="fk-modern-trust-item">
                <span className="fk-modern-trust-icon"><CircleHelp size={24} aria-hidden="true" /></span>
                <div>
                  <h3>{hasContact ? "অর্ডার সহায়তা" : "অর্ডার সামারি"}</h3>
                  {hasContact
                    ? <ContactLinks contact={contact} publicMode={publicMode} />
                    : <p>কনফার্ম করার আগে সর্বমোট মূল্য দেখে নিন।</p>}
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="lp-checkout-anchor fk-modern-checkout" ref={checkoutRef}>
          {publicMode ? checkout : orderForm.enabled && (
            <OrderCheckout key={page._id} page={page} previewMode />
          )}
        </div>

        <footer className="fk-modern-footer ms-preview-footer">
          <div className="fk-modern-shell">
            <div className="fk-modern-footer-grid">
              <div>
                <Brand logoUrl={logoUrl} name={brand} footer />
                {(productName !== brand) && <p className="fk-modern-footer-product">{productName}</p>}
              </div>

              <div className="fk-modern-footer-nav">
                <h3>Quick Links</h3>
                {nav.map(item => (
                  <button key={item.text} type="button" onClick={() => scrollToSection(item.target)}>{item.text}</button>
                ))}
                {orderForm.enabled && (
                  <button type="button" onClick={goToOrder}>অর্ডার ফর্ম</button>
                )}
              </div>

              {hasContact && (
                <div>
                  <h3>যোগাযোগ</h3>
                  <ContactLinks contact={contact} publicMode={publicMode} />
                </div>
              )}
            </div>

            {publicMode && (
              <div className="fk-modern-footer-bottom">
                {page.slug && (
                  <a className="fk-privacy-footer-link" href={`/${encodeURIComponent(page.slug)}/privacy-policy`}>
                    Privacy Policy
                  </a>
                )}
                {privacySettings}
              </div>
            )}
          </div>
        </footer>

        {orderForm.enabled && design.stickyOrderButton && (
          <div className="lp-sticky-order fk-modern-sticky">
            <div>
              <small>প্রোডাক্ট মূল্য</small>
              <strong>৳{money(product.salePrice)}</strong>
            </div>
            <button className="ms-preview-cta" type="button" onClick={goToOrder}>
              <ShoppingBag size={18} aria-hidden="true" />
              {design.buttonText}
            </button>
          </div>
        )}
      </article>
    </div>
  );
}

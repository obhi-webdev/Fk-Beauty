
import { useRef } from "react";
import ProductGallery from "./ProductGallery";
import ContentSection from "./ContentSection";
import OrderCheckout from "../public/OrderCheckout";
import ModernStorefront from "./ModernStorefront";
import { ShoppingBag, ShieldCheck, Truck } from "lucide-react";

function safeBrandLogo(value) {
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

export default function LandingPreview({
  page,
  mobile = false,
  publicMode = false,
  checkout = null,
  privacySettings = null,
  onCheckoutStart,
}) {
  const {
    product,
    design,
    sections,
    delivery,
    orderForm,
    contact,
  } = page;


  const checkoutRef = useRef(null);
  const logoUrl = safeBrandLogo(contact?.logoUrl);

  function goToOrder() {

    if (publicMode && orderForm.enabled) {

      try {
        onCheckoutStart?.(1);
      } catch {
        // Tracking must not interrupt checkout.
      }

    }

    checkoutRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const discount =
    product.regularPrice > product.salePrice &&
    product.salePrice > 0
      ? Math.round(
          (1 - product.salePrice / product.regularPrice) * 100
        )
      : 0;

  const money = value =>
    Number(value || 0).toLocaleString("bn-BD");

  if (design.template === "modern") {
    return (
      <ModernStorefront
        page={page}
        mobile={mobile}
        publicMode={publicMode}
        checkout={checkout}
        privacySettings={privacySettings}
        checkoutRef={checkoutRef}
        goToOrder={goToOrder}
        logoUrl={logoUrl}
      />
    );
  }

  return (
    <div className="ms-preview-viewport">

      <article
        className={`ms-preview-page ${
          mobile ? "is-mobile" : ""
        } ${publicMode ? "is-public" : ""
        } template-${design.template
        }`}
        style={{
          "--lp-primary": design.primaryColor,
          "--lp-secondary": design.secondaryColor,
          "--lp-background": design.backgroundColor,
          background: design.backgroundColor,
          fontFamily: `"${design.fontFamily}", sans-serif`,
        }}
      >

        <header className="ms-preview-brand">
          <div className="lp-brand-identity">

            {logoUrl && (
              <img
                key={logoUrl}
                className="lp-brand-logo"
                src={logoUrl}
                alt=""
                width={120}
                height={48}
                referrerPolicy="no-referrer"
                onError={event => {
                  event.currentTarget.hidden = true;
                }}
              />
            )}

            <span>
              {contact.businessName || page.title}
            </span>

          </div>
        </header>

        <section className="ms-preview-hero">


          <div className="ms-preview-gallery">
            <ProductGallery
              media={product.media}
              productName={product.name}
            />
          </div>

          <div className="ms-preview-product">
            {discount > 0 && (
              <span className="lp-discount-badge">
                {discount}% ছাড়
              </span>
            )}


            <h1>
              {product.headline ||
                product.name ||
                "আপনার প্রোডাক্টের নাম"}
            </h1>

            <p>{product.description}</p>

            <div className="ms-preview-price">
              {product.regularPrice > product.salePrice && (
                <del>৳{money(product.regularPrice)}</del>
              )}

              <strong>৳{money(product.salePrice)}</strong>
            </div>

            {orderForm.enabled && (
              <>
                <button
                  type="button"
                  className="ms-preview-cta"
                  onClick={goToOrder}
                >
                  <ShoppingBag size={20} />
                  {design.buttonText}
                </button>

                <div className="lp-hero-trust">
                  <span><ShieldCheck size={19} /> ক্যাশ অন ডেলিভারি</span>
                  <span><Truck size={19} /> {delivery.freeDelivery
                    ? "ফ্রি ডেলিভারি"
                    : "ডেলিভারি চার্জ নিচে দেখুন"}</span>
                </div>
              </>
            )}

          </div>

        </section>


        {sections.map((section, index) => (
          <ContentSection
            key={section._id || index}
            section={section}
            orderEnabled={orderForm.enabled}
            buttonText={design.buttonText}
            onOrder={goToOrder}
          />
        ))}


        <div
          className="lp-checkout-anchor"
          ref={checkoutRef}
        >
          {publicMode ? checkout : orderForm.enabled && (
            <OrderCheckout key={page._id} page={page} previewMode />
          )}


        </div>

        <footer className="ms-preview-footer">
          {contact.businessName || page.title}
          {contact.phone && <p>{contact.phone}</p>}

          {publicMode && page.slug && (
            <a
              className="fk-privacy-footer-link"
              href={`/${encodeURIComponent(page.slug)}/privacy-policy`}
            >
              Privacy Policy
            </a>
          )}

          {publicMode && privacySettings}

        </footer>


        {orderForm.enabled && design.stickyOrderButton && (
          <div className="lp-sticky-order">
            <div>
              <small>প্রোডাক্ট মূল্য</small>
              <strong>৳{money(product.salePrice)}</strong>
            </div>

            <button
              type="button"
              className="ms-preview-cta"
              onClick={goToOrder}
            >
              <ShoppingBag size={18} />
              {design.buttonText}
            </button>
          </div>
        )}

      </article>

    </div>
  );
}

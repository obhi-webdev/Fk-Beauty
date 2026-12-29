
import { useRef } from "react";
import ProductGallery from "./ProductGallery";
import ContentSection from "./ContentSection";
import { ShoppingBag } from "lucide-react";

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
              <button
                type="button"
                className="ms-preview-cta"
                onClick={goToOrder}
              >
                <ShoppingBag size={17} />
                {design.buttonText}
              </button>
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
          <section
            id="builder-order-preview"
            className="ms-preview-order"
          >
            <h2>{orderForm.heading}</h2>

            <label>
              আপনার নাম
              <input disabled placeholder="সম্পূর্ণ নাম" />
            </label>

            <label>
              মোবাইল নম্বর
              <input disabled placeholder="01XXXXXXXXX" />
            </label>

            <label>
              সম্পূর্ণ ঠিকানা
              <textarea disabled rows={3} />
            </label>

            {orderForm.allowQuantity && (
              <label>
                পরিমাণ
                <input disabled type="number" value={1} />
              </label>
            )}

            <label>
              ডেলিভারি এলাকা
              <select disabled>
                <option>ঢাকার ভিতরে</option>
                <option>ঢাকার বাইরে</option>
              </select>
            </label>

            <div className="ms-preview-summary">
              <p>প্রোডাক্ট মূল্য: ৳{money(product.salePrice)}</p>

              <p>
                ডেলিভারি চার্জ: ৳{
                  money(delivery.freeDelivery
                    ? 0
                    : delivery.insideDhaka)
                }
              </p>

              <strong>
                মোট: ৳{
                  money(
                    product.salePrice +
                    (delivery.freeDelivery
                      ? 0
                      : delivery.insideDhaka)
                  )
                }
              </strong>
            </div>

            <button
              type="button"
              className="ms-preview-cta"
              disabled
            >
              অর্ডার কনফার্ম করুন
            </button>

            <small>Preview only — Order submission disabled</small>

          </section>
        )}


        </div>

        <footer className="ms-preview-footer">
          {contact.businessName || page.title}
          {contact.phone && <p>{contact.phone}</p>}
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

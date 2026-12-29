import { useState, useRef } from "react";

import {
  ShoppingBag,
  ShieldCheck,
  CheckCircle2,
  LoaderCircle,
  Truck,
} from "lucide-react";

import { publicPages } from "../../services/publicPages";
import { safeMediaUrl } from "../../utils/safeMediaUrl";

const money = value =>
  Number(value).toLocaleString("bn-BD", {
    maximumFractionDigits: 2,
  });

export default function OrderCheckout({
  page,
  onCheckoutStart,
  onPurchase,
  getOrderTracking,
  previewMode = false,
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [area, setArea] = useState("insideDhaka");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const lock = useRef(false);
  const submission = useRef(null);

  const { product, delivery, orderForm } = page;
  const FormElement = previewMode ? "div" : "form";
  const productImage = (product.media || []).find(
    item => item.type !== "video" && safeMediaUrl(item.url)
  );

  const subtotal = Math.round(
    product.salePrice * 100
  ) * quantity / 100;

  const deliveryCharge = delivery.freeDelivery
    ? 0
    : delivery[area];

  const total = (
    Math.round(subtotal * 100) +
    Math.round(deliveryCharge * 100)
  ) / 100;

  async function submit(event) {
    event.preventDefault();

    if (previewMode || lock.current || receipt) return;

    lock.current = true;
    setSubmitting(true);
    setError("");

    try {
      const params = new URLSearchParams(
        window.location.search
      );

      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        note: note.trim(),
        quantity: orderForm.allowQuantity
          ? quantity
          : 1,
        deliveryArea: area,

        source: {
          utmSource: (
            params.get("utm_source") || ""
          ).slice(0, 200),

          utmMedium: (
            params.get("utm_medium") || ""
          ).slice(0, 200),

          utmCampaign: (
            params.get("utm_campaign") || ""
          ).slice(0, 200),

          utmContent: (
            params.get("utm_content") || ""
          ).slice(0, 200),
        },
      };

      const signature = JSON.stringify(payload);

      if (
        !submission.current ||
        submission.current.signature !== signature
      ) {
        submission.current = {
          signature,
          key: crypto.randomUUID(),
        };
      }

      const trackingSnapshot =
        getOrderTracking?.() ||
        { consent: false };

      if (!submission.current.trackingSnapshot) {
        submission.current.trackingSnapshot =
          trackingSnapshot;
      }

      const submittedTracking =
        submission.current.trackingSnapshot.consent &&
        trackingSnapshot.consent
          ? submission.current.trackingSnapshot
          : { consent: false };

      if (!submittedTracking.consent) {
        submission.current.trackingSnapshot =
          { consent: false };
      }

      const result = await publicPages.order(
        page.slug,
        {
          ...payload,
          idempotencyKey: submission.current.key,

          tracking: submittedTracking,
        }
      );

      setReceipt(result);

      try {
        if (submittedTracking.consent) {
          onPurchase?.(result);
        }
      } catch {
        // A tracking failure must never fail an order.
      }

    } catch (err) {
      setError(
        err.response?.data?.errors
          ?.map(item => item.message)
          .join(" | ")
        || err.response?.data?.message
        || "অর্ডার নিশ্চিত করা যায়নি। একই তথ্য দিয়ে আবার চেষ্টা করুন।"
      );

    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <section
        id="builder-order-preview"
        className="ms-preview-order lp-success"
        role="status"
      >
        <CheckCircle2 size={58} />

        <h2>আপনার অর্ডার সফল হয়েছে!</h2>

        <p>
          ধন্যবাদ! আপনার অর্ডারটি আমরা গ্রহণ করেছি।
          অর্ডার নিশ্চিত করতে আমাদের প্রতিনিধি
          আপনার সঙ্গে যোগাযোগ করতে পারেন।
        </p>

        <div className="lp-receipt">
          <small>Order Number</small>
          <strong>{receipt.orderNumber}</strong>

          <hr />

          <p>{receipt.productName}</p>

          <p>পরিমাণ: {money(receipt.quantity)} টি</p>

          <p>
            ডেলিভারি চার্জ:
            ৳{money(receipt.deliveryCharge)}
          </p>

          <h3>
            সর্বমোট: ৳{money(receipt.total)}
          </h3>
        </div>

        <p>পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন।</p>
      </section>
    );
  }

  return (
    <section
      id="builder-order-preview"
      className="ms-preview-order lp-checkout"
    >
      <h2>{orderForm.heading}</h2>

      <p className="lp-checkout-subtitle">
        ক্যাশ অন ডেলিভারিতে পণ্য অর্ডার করুন।
      </p>

      <FormElement
          onSubmit={submit}
          onFocusCapture={() => {
            if (previewMode) return;
            try {
              onCheckoutStart?.(quantity);
            } catch {
              // Tracking must not interrupt checkout.
            }
          }}
        >
        <fieldset disabled={submitting || previewMode}>
          <div className="lp-checkout-grid">
          <div className="lp-checkout-fields">

          <label>
            আপনার নাম *
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="সম্পূর্ণ নাম"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
            />
          </label>

          <label>
            মোবাইল নম্বর *
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              maxLength={30}
              required
            />
          </label>

          <label>
            সম্পূর্ণ ঠিকানা
            {orderForm.requireAddress ? " *" : ""}
            <textarea
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="বাসা, রোড, থানা ও জেলা"
              autoComplete="street-address"
              rows={3}
              maxLength={500}
              minLength={orderForm.requireAddress ? 5 : 0}
              required={orderForm.requireAddress}
            />
          </label>

          {orderForm.allowQuantity && (
            <label>
              পণ্যের পরিমাণ
              <select
                value={quantity}
                onChange={e =>
                  setQuantity(Number(e.target.value))}
              >
                {Array.from(
                  { length: previewMode ? 1 : orderForm.maxQuantity },
                  (_, index) => index + 1
                ).map(value => (
                  <option key={value} value={value}>
                    {money(value)} টি
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="lp-delivery-options" role="group" aria-label="ডেলিভারি এলাকা">

            <strong>
              <Truck size={17} />
              ডেলিভারি এলাকা
            </strong>

            {[
              ["insideDhaka", "ঢাকার ভিতরে"],
              ["outsideDhaka", "ঢাকার বাইরে"],
            ].map(([key, label]) => (
              <label
                key={key}
                className={
                  `lp-delivery-option ${
                    area === key ? "selected" : ""
                  }`
                }
              >
                <input
                  type="radio"
                  name="delivery-area"
                  value={key}
                  checked={area === key}
                  onChange={() => setArea(key)}
                />

                <span>{label}</span>

                <b>
                  ৳{money(
                    delivery.freeDelivery
                      ? 0
                      : delivery[key]
                  )}
                </b>
              </label>
            ))}

          </div>

          <label>
            অতিরিক্ত নির্দেশনা (ঐচ্ছিক)
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </label>

          </div>
          <aside className="lp-checkout-sidebar">
          <div className="lp-order-summary">

            <h3>অর্ডার সামারি</h3>
            <div className="lp-summary-product">
              {productImage && (
                <img
                  src={safeMediaUrl(productImage.url)}
                  alt={productImage.alt || product.name}
                  loading="lazy"
                />
              )}
              <div>
                <strong>{product.name || product.headline}</strong>
                <span>{money(orderForm.allowQuantity ? quantity : 1)} টি</span>
              </div>
            </div>

            <div>
              <span>প্রোডাক্ট মূল্য</span>
              <b>৳{money(subtotal)}</b>
            </div>

            <div>
              <span>ডেলিভারি চার্জ</span>
              <b>৳{money(deliveryCharge)}</b>
            </div>

            <div className="lp-order-total">
              <strong>সর্বমোট</strong>
              <strong>৳{money(total)}</strong>
            </div>

          </div>

          {error && (
            <div className="lp-order-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="ms-preview-cta"
            type={previewMode ? "button" : "submit"}
            disabled={submitting || previewMode}
          >
            {submitting ? (
              <LoaderCircle
                size={19}
                className="ms-spinner"
              />
            ) : (
              <ShoppingBag size={19} />
            )}

            {submitting
              ? "অর্ডার প্রসেস হচ্ছে..."
              : "অর্ডার কনফার্ম করুন"}
          </button>

          <div className="lp-checkout-trust">
            <ShieldCheck size={17} />
            পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন
          </div>
          </aside>
          </div>
        </fieldset>
      </FormElement>

      {previewMode && (
        <small>Preview only — Order submission disabled</small>
      )}

    </section>
  );
}

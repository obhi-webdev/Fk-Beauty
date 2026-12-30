import useLandingTracking from "../../hooks/useLandingTracking";
import TrackingConsent from "../../components/public/TrackingConsent";
import "../../styles/tracking-consent.css";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { LoaderCircle, PackageX } from "lucide-react";

import LandingPreview from
  "../../components/builder/LandingPreview";

import OrderCheckout from
  "../../components/public/OrderCheckout";

import { publicPages } from
  "../../services/publicPages";

export default function PublicLandingPage() {
  const { slug } = useParams();

  return (
    <PublicLandingPageContent
      key={slug}
      slug={slug}
    />
  );
}

function PublicLandingPageContent({ slug }) {

  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    publicPages.get(slug, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setPage(data);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.status === 404
              ? "পেজটি বর্তমানে পাওয়া যাচ্ছে না।"
              : "পেজটি লোড করা যাচ্ছে না।"
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (!page) return;

    const oldTitle = document.title;

    document.title =
      page.seo?.title ||
      page.product?.name ||
      page.title;

    let meta = document.querySelector(
      'meta[name="description"]'
    );

    const existed = Boolean(meta);
    const previous = meta?.getAttribute("content");

    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }

    meta.content =
      page.seo?.description ||
      page.product?.description?.slice(0, 160) ||
      "";

    return () => {
      document.title = oldTitle;

      if (!existed) {
        meta.remove();
      } else {
        meta.content = previous || "";
      }
    };
  }, [page]);

  const tracking = useLandingTracking(
    page?.slug === slug ? page : null
  );

  useEffect(() => {

    if (page && window.location.hash === "#privacy-settings") {

      const settings =
        document.getElementById("privacy-settings");

      if (settings?.tagName === "DETAILS") {
        settings.open = true;
      }

      settings?.scrollIntoView({ block: "center" });

    }

  }, [page]);

  if (loading) {
    return (
      <main className="lp-public-state">
        <LoaderCircle
          className="ms-spinner"
          size={30}
        />
        লোড হচ্ছে...
      </main>
    );
  }

  if (!page) {
    return (
      <main className="lp-public-state">
        <PackageX size={52} strokeWidth={1.4} />
        <h2>{error}</h2>
        <p>অনুগ্রহ করে সঠিক লিংক ব্যবহার করুন।</p>
      </main>
    );
  }

  const directMode =
    page.tracking?.trackingMode === "direct_authorized";

  return (
    <main
      className="lp-public"
      style={{
        background: page.design.backgroundColor,
      }}
    >
      <LandingPreview
        key={page._id}
        page={page}
        publicMode
        privacySettings={
          tracking.enabled && directMode ? (
            <details
              id="privacy-settings"
              className="fk-footer-privacy-settings"
            >
              <summary>Privacy Settings</summary>

              <div className="fk-footer-privacy-panel">
                <TrackingConsent
                  choice={tracking.choice}
                  onChange={tracking.changeConsent}
                  onManage={tracking.manageConsent}
                />
              </div>
            </details>
          ) : null
        }
        onCheckoutStart={tracking.initiateCheckout}
        checkout={
          page.orderForm.enabled
            ? <OrderCheckout
                key={page._id}
                page={page}
                onCheckoutStart={tracking.initiateCheckout}
                onPurchase={tracking.purchase}
                getOrderTracking={tracking.getOrderTracking}
              />
            : null
        }
      />

      {tracking.enabled && !directMode && (
        <div id="privacy-settings">
          <TrackingConsent
            choice={tracking.choice}
            onChange={tracking.changeConsent}
            onManage={tracking.manageConsent}
          />
        </div>
      )}

    </main>
  );
}

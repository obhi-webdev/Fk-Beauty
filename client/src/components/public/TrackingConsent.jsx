import { ShieldCheck } from "lucide-react";

export default function TrackingConsent({
  choice,
  onChange,
  onManage,
}) {

  if (choice !== null) {
    return (
      <button
        type="button"
        className="moas-consent-manage"
        onClick={onManage}
      >
        <ShieldCheck size={15} />
        গোপনীয়তা সেটিংস
      </button>
    );
  }

  return (
    <section
      className="moas-consent-compact"
      aria-label="Marketing tracking preferences"
    >
      <p>
        বিজ্ঞাপনের কার্যকারিতা পরিমাপে ঐচ্ছিক ট্র্যাকিং
        ব্যবহার করি। অনুমতি না দিলেও অর্ডার করা যাবে।
      </p>

      <div className="moas-consent-compact-actions">

        <button
          type="button"
          onClick={() => onChange("denied")}
        >
          অনুমতি দেব না
        </button>

        <button
          type="button"
          onClick={() => onChange("granted")}
        >
          অনুমতি দিন
        </button>

      </div>
    </section>
  );
}

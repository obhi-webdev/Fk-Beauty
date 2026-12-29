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
      className="moas-consent-banner"
      aria-label="Marketing tracking preferences"
    >
      <div className="moas-consent-heading">
        <ShieldCheck size={22} />
        <strong>আপনার গোপনীয়তা</strong>
      </div>

      <p>
        বিজ্ঞাপনের কার্যকারিতা পরিমাপ করতে আমরা
        ঐচ্ছিক মার্কেটিং ট্র্যাকিং ব্যবহার করি।
        অনুমতি না দিলেও আপনি অর্ডার করতে পারবেন।
      </p>

      <div className="moas-consent-actions">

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

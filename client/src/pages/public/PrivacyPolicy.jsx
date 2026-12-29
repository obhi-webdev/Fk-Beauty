import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { publicPages } from "../../services/publicPages";

import "../../styles/privacy-policy.css";

export default function PrivacyPolicy() {

  const { slug } = useParams();
  const [page, setPage] = useState(null);

  const landingUrl = `/${encodeURIComponent(slug)}`;

  useEffect(() => {

    const controller = new AbortController();

    publicPages.get(slug, controller.signal)
      .then(data => {

        if (!controller.signal.aborted) {
          setPage(data);
        }

      })
      .catch(() => {});

    return () => controller.abort();

  }, [slug]);

  useEffect(() => {

    const previous = document.title;

    document.title = "Privacy Policy";

    return () => {
      document.title = previous;
    };

  }, []);

  const business =
    page?.contact?.businessName ||
    page?.title ||
    "ওয়েবসাইট পরিচালনাকারী প্রতিষ্ঠান";

  return (

    <main className="fk-privacy-page">

      <div className="fk-privacy-container">

        <a
          href={landingUrl}
          className="fk-privacy-back"
        >
          <ArrowLeft size={18} />
          পণ্য পেজে ফিরে যান
        </a>

        <header className="fk-privacy-header">

          <ShieldCheck size={44} />

          <h1>Privacy Policy</h1>

          <p>গোপনীয়তা নীতিমালা — {business}</p>

        </header>

        <article className="fk-privacy-content">

          <section>

            <h2>১. আমাদের গোপনীয়তা নীতি</h2>

            <p>
              আপনার ব্যক্তিগত তথ্যের গোপনীয়তা গুরুত্বপূর্ণ।
              এই নীতিমালায় ওয়েবসাইটে সংগৃহীত তথ্য,
              তথ্য ব্যবহারের উদ্দেশ্য এবং আপনার
              গোপনীয়তা পছন্দ সম্পর্কে জানানো হয়েছে।
            </p>

          </section>

          <section>

            <h2>২. যেসব তথ্য সংগ্রহ করা হয়</h2>

            <ul>
              <li>নাম ও মোবাইল নম্বর</li>
              <li>পণ্য ডেলিভারির ঠিকানা</li>
              <li>অর্ডারের তথ্য ও অতিরিক্ত নির্দেশনা</li>
              <li>
                প্রযোজ্য অনুমতি অনুযায়ী ব্রাউজার,
                ডিভাইস ও ওয়েবসাইট ব্যবহারের তথ্য
              </li>
            </ul>

          </section>

          <section>

            <h2>৩. তথ্য ব্যবহারের উদ্দেশ্য</h2>

            <ul>
              <li>অর্ডার গ্রহণ ও প্রক্রিয়াকরণ</li>
              <li>পণ্য ডেলিভারি</li>
              <li>কাস্টমার সাপোর্ট</li>
              <li>ওয়েবসাইটের কার্যকারিতা উন্নয়ন</li>
              <li>
                অনুমোদিত বিজ্ঞাপন পরিমাপ ও
                মার্কেটিং বিশ্লেষণ
              </li>
            </ul>

          </section>

          <section>

            <h2>৪. Meta Pixel ও Conversions API</h2>

            <p>
              বিজ্ঞাপনের কার্যকারিতা পরিমাপের জন্য
              এই ওয়েবসাইটে Meta Pixel এবং
              Conversions API ব্যবহার করা হতে পারে।
              প্রযোজ্য অনুমতি ও সেটিংসের ভিত্তিতে
              নিম্নোক্ত ইভেন্ট পাঠানো হতে পারে।
            </p>

            <ul>
              <li>PageView</li>
              <li>ViewContent</li>
              <li>InitiateCheckout</li>
              <li>Purchase</li>
            </ul>

            <p>
              অনুমোদিত ক্ষেত্রে IP address,
              browser identifiers এবং অর্ডারের
              সীমিত তথ্য ব্যবহৃত হতে পারে।
              ইভেন্ট মিলিয়ে নেওয়ার জন্য মোবাইল
              নম্বরের মতো নির্দিষ্ট তথ্য hash করে
              পাঠানো হতে পারে।
            </p>

          </section>

          <section>

            <h2>৫. কুকিজ ও ট্র্যাকিং পছন্দ</h2>

            <p>
              বিজ্ঞাপন পরিমাপের জন্য কুকিজ ও
              ব্রাউজার স্টোরেজ ব্যবহৃত হতে পারে।
              আপনি Landing Page-এর গোপনীয়তা
              সেটিংস থেকে আপনার পছন্দ পরিবর্তন
              করতে পারবেন।
            </p>

            <a
              href={`${landingUrl}#privacy-settings`}
              className="fk-privacy-action"
            >
              গোপনীয়তা সেটিংস পরিবর্তন করুন
            </a>

          </section>

          <section>

            <h2>৬. তৃতীয় পক্ষের সেবা</h2>

            <p>
              ওয়েবসাইট হোস্টিং, ডেটাবেজ,
              পণ্য ডেলিভারি ও অনুমোদিত
              বিজ্ঞাপন পরিমাপের জন্য প্রয়োজনীয়
              তৃতীয় পক্ষের সেবা ব্যবহার করা হতে পারে।
            </p>

            <a
              href="https://www.facebook.com/privacy/policy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Meta Privacy Policy
            </a>

          </section>

          <section>

            <h2>৭. তথ্য সংরক্ষণ ও নিরাপত্তা</h2>

            <p>
              অর্ডার পরিচালনা, হিসাবরক্ষণ এবং
              প্রযোজ্য আইনগত প্রয়োজন অনুযায়ী
              তথ্য সংরক্ষণের প্রয়োজন হতে পারে।
              নির্দিষ্ট সংরক্ষণকাল সম্পর্কে জানতে
              আমাদের সঙ্গে যোগাযোগ করুন।
            </p>

            <p>
              তথ্য সুরক্ষার জন্য উপযুক্ত প্রযুক্তিগত
              ও সাংগঠনিক ব্যবস্থা ব্যবহার করা হয়।
              তবে কোনো অনলাইন ব্যবস্থা সম্পূর্ণ
              ঝুঁকিমুক্ত নয়।
            </p>

          </section>

          <section>

            <h2>৮. আপনার অধিকার</h2>

            <p>
              প্রযোজ্য আইন অনুযায়ী আপনি
              ব্যক্তিগত তথ্যের বিষয়ে জানতে,
              সংশোধন বা মুছে ফেলার অনুরোধ করতে
              এবং বিজ্ঞাপন ট্র্যাকিংয়ের সম্মতি
              প্রত্যাহার করতে পারেন।
            </p>

          </section>

          <section>

            <h2>৯. যোগাযোগ</h2>

            <p>
              গোপনীয়তা সম্পর্কিত প্রশ্নের জন্য
              {business}-এর সঙ্গে যোগাযোগ করুন।
            </p>

            {page?.contact?.phone && (
              <p>ফোন: {page.contact.phone}</p>
            )}

            {page?.contact?.email && (
              <p>ইমেইল: {page.contact.email}</p>
            )}

          </section>

        </article>

      </div>

    </main>

  );

}

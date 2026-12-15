import { Link } from "@tanstack/react-router";

import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

type Faq = {
  readonly answer: () => string;
  readonly question: () => string;
};

const faqs = [
  { answer: m.faq_experience_a, question: m.faq_experience_q },
  { answer: m.faq_postpartum_a, question: m.faq_postpartum_q },
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
] as const satisfies ReadonlyArray<Faq>;

/** Questions as big round bars to tap; the open one turns butter. */
export function HejFaq() {
  return (
    <section className="hej-page bg-(--hej-cream)" id="faq">
      <div className="hej-wrap grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-10">
            <h2 className="hej-display hej-h2">{m.faq_title()}</h2>
            <span aria-hidden="true" className="hej-emoji hej-emoji--heart mt-6 max-lg:hidden" />
          </div>
        </div>
        <div className="hej-faq lg:col-span-7">
          {faqs.map((faq) => (
            <details key={faq.question()}>
              <summary>{faq.question()}</summary>
              <p>{faq.answer()}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

const terms = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
] as const satisfies ReadonlyArray<() => string>;

/** The small print, kept readable: six counted points on pink. */
export function HejTerms() {
  return (
    <section className="hej-page bg-(--hej-pink)">
      <div className="hej-wrap">
        <h2 className="hej-display text-[clamp(2.5rem,9vw,4.5rem)]">{m.terms_title()}</h2>
        <ol className="hej-terms mt-10">
          {terms.map((term) => (
            <li key={term()}>
              <p>{term()}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The last coloured page: two huge buttons, one for mail and one for Instagram. */
export function HejContact() {
  return (
    <section className="hej-page bg-(--hej-coral)" id="contact">
      <div className="hej-wrap">
        <span aria-hidden="true" className="hej-emoji hej-emoji--hearts" />
        <h2 className="hej-display hej-h2 mt-4 lg:text-[clamp(6rem,11vw,9rem)]!">
          {m.contact_title()}
        </h2>
        <p className="hej-lede mt-6">{m.contact_body()}</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:max-w-5xl">
          <a className="hej-contact-link" href={`mailto:${CONTACT_EMAIL}`}>
            <span className="hej-contact-link__label">{m.contact_email_label()}</span>
            <span className="hej-contact-link__value">{CONTACT_EMAIL}</span>
          </a>
          <a
            className="hej-contact-link [--hej-btn:var(--hej-cream)]"
            href={INSTAGRAM_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="hej-contact-link__label">{m.contact_instagram_label()}</span>
            <span className="hej-contact-link__value">
              {m.design_hej_handle({ handle: INSTAGRAM_HANDLE })}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function HejFooter() {
  return (
    <footer className="hej-page hej-page--last bg-(--hej-cream) pt-12!">
      <div className="hej-wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div>
          <p className="hej-display text-[clamp(2.25rem,9vw,3.5rem)]">{m.app_name()}</p>
          <p className="mt-3 font-[650]">{m.footer_made_with()}</p>
        </div>
        <div className="text-base">
          <p>{m.placeholder_photos_note()}</p>
          <Link className="hej-link mt-1 inline-flex min-h-11 items-center" to="/designs">
            {m.design_hej_back()}
          </Link>
        </div>
      </div>
    </footer>
  );
}

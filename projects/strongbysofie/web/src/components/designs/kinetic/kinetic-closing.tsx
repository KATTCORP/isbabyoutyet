import { Link } from "@tanstack/react-router";

import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import {
  anchorHref,
  MAILTO_HREF,
  ROUND_IDS,
  TOP_ID,
} from "@/components/designs/kinetic/kinetic-links";
import { KineticPhoto } from "@/components/designs/kinetic/kinetic-photo";
import { KineticRound } from "@/components/designs/kinetic/kinetic-round";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";

type Faq = {
  readonly answer: () => string;
  readonly question: () => string;
};

const FAQS = [
  { answer: m.faq_experience_a, question: m.faq_experience_q },
  { answer: m.faq_postpartum_a, question: m.faq_postpartum_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

const TERMS = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
] as const;

/** Round 4: Sofie herself, and personal training. */
export function AboutRound() {
  return (
    <KineticRound id={ROUND_IDS.about} number={4} title={m.nav_about()} tone="blush">
      <div className="kt-about">
        <figure className="kt-about__media">
          <KineticPhoto className="kt-about__img" eager={false} photo={photos.bagWall} />
        </figure>
        <div className="kt-about__copy kt-reveal">
          <h3 className="kt-about__title">{m.about_title()}</h3>
          <p className="kt-lead">{m.about_body()}</p>
          <p className="kt-fineprint">{m.about_placeholder_note()}</p>

          <div className="kt-pt">
            <h3 className="kt-subhead kt-subhead--flush">{m.pt_title()}</h3>
            <p>{m.pt_body()}</p>
            <a className="kt-btn kt-btn--gold" href={MAILTO_HREF}>
              <span className="kt-btn__label">{m.pt_cta()}</span>
            </a>
          </div>
        </div>
      </div>
    </KineticRound>
  );
}

/** Round 5: questions as native `<details>`, then the booking terms. */
export function FaqRound() {
  return (
    <KineticRound id={ROUND_IDS.faq} number={5} title={m.nav_faq()} tone="gold">
      <h3 className="kt-subhead kt-subhead--flush">{m.faq_title()}</h3>
      <div className="kt-faq">
        {FAQS.map((faq) => (
          <details className="kt-faq__item kt-reveal" key={faq.question()}>
            <summary className="kt-faq__question">{faq.question()}</summary>
            <p className="kt-faq__answer">{faq.answer()}</p>
          </details>
        ))}
      </div>

      <h3 className="kt-subhead">{m.terms_title()}</h3>
      <ol className="kt-terms">
        {TERMS.map((term) => (
          <li className="kt-terms__item" key={term()}>
            {term()}
          </li>
        ))}
      </ol>
    </KineticRound>
  );
}

/** The final bell: contact, big and loud. */
export function FinalBell() {
  return (
    <section aria-labelledby="kt-contact-title" className="kt-final" id={ROUND_IDS.contact}>
      <div className="kt-final__inner">
        <p className="kt-final__kicker">
          <BellIcon className="kt-final__bell" />
          {m.design_kinetic_final_kicker()}
        </p>
        <p className="kt-final__ding kt-stroke">{m.design_kinetic_final_bell()}</p>
        <h2 className="kt-final__title" id="kt-contact-title">
          {m.contact_title()}
        </h2>
        <p className="kt-final__body">{m.contact_body()}</p>
        <ul className="kt-final__links">
          <li>
            <a className="kt-contact" href={MAILTO_HREF}>
              <span className="kt-contact__label">{m.contact_email_label()}</span>
              <span className="kt-contact__value">{CONTACT_EMAIL}</span>
            </a>
          </li>
          <li>
            <a className="kt-contact" href={INSTAGRAM_URL} rel="noreferrer" target="_blank">
              <span className="kt-contact__label">{m.contact_instagram_label()}</span>
              <span className="kt-contact__value">
                {m.design_kinetic_instagram_handle({ handle: INSTAGRAM_HANDLE })}
              </span>
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}

export function KineticFooter() {
  return (
    <footer className="kt-footer">
      <p className="kt-footer__mark">{m.app_name()}</p>
      <p className="kt-footer__made">{m.footer_made_with()}</p>
      <p className="kt-fineprint">{m.placeholder_photos_note()}</p>
      <p className="kt-footer__links">
        <a href={anchorHref(TOP_ID)}>{m.design_kinetic_top()}</a>
        <Link to="/designs">{m.design_kinetic_back()}</Link>
      </p>
    </footer>
  );
}

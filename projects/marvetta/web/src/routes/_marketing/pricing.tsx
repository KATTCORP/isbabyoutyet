import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { PricingView } from "@/components/marketing/pricing-view";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { CALCULATOR_DEFAULTS, CALCULATOR_LIMITS, calculatorNumber } from "@/lib/pricing";
import type { CalculatorInput } from "@/lib/pricing";
import { percentOf, MARVETTA_FEE_BASIS_POINTS } from "@/lib/pricing";
import { lenient } from "@/lib/search-params";
import { m } from "@/paraglide/messages";

/** The calculator lives in the URL, so an estimate can be shared; junk falls back to defaults. */
const pricingSearchSchema = z.object({
  bookings: lenient(z.coerce.number()).transform((value) =>
    calculatorNumber(value, {
      fallback: CALCULATOR_DEFAULTS.bookings,
      max: CALCULATOR_LIMITS.bookings,
    }),
  ),
  founding: lenient(z.stringbool().or(z.boolean())).transform((value) => value === true),
  price: lenient(z.coerce.number()).transform((value) =>
    calculatorNumber(value, {
      fallback: CALCULATOR_DEFAULTS.priceKr,
      max: CALCULATOR_LIMITS.priceKr,
    }),
  ),
});

export const Route = createFileRoute("/_marketing/pricing")({
  validateSearch: pricingSearchSchema,
  head: (ctx) =>
    marketingHead({
      description: m.mk_pricing_lead({ fee: percentOf(MARVETTA_FEE_BASIS_POINTS) }),
      locale: ctx.match.context.locale,
      path: "/pricing",
      title: pageTitle(m.mk_nav_pricing()),
    }),
  component: PricingPage,
});

function PricingPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const calculator: CalculatorInput = {
    bookings: search.bookings,
    founding: search.founding,
    priceKr: search.price,
  };
  return (
    <PricingView
      calculator={calculator}
      onCalculatorChange={(next) => {
        void navigate({
          replace: true,
          resetScroll: false,
          search: {
            bookings: next.bookings,
            founding: next.founding || undefined,
            price: next.priceKr,
          },
          to: "/pricing",
        });
      }}
    />
  );
}

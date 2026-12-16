// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import type { RefundChoice } from "@marvetta/backend/src/bookingRules";
import { expect, test, vi } from "vitest";

import { useFormGuard } from "@/components/Form";
import { CancelOrderDialogView } from "@/components/manage/schedule/cancel-dialogs";
import type { OrderDetail } from "@/components/manage/schedule/cancel-dialogs";
import { formatMoney } from "@/lib/format";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { bookingId, CUSTOMERS, fakeId, OFFERINGS, orderId, SESSIONS } from "@/test/studioFixtures";

/** Maja's intro course: 8 sessions at 200 kr, four of them still to come. */
function orderDetail(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    customer: { _id: CUSTOMERS.maja._id, name: "Maja Lind" },
    offering: { _id: OFFERINGS.intro._id, kind: "course", title: OFFERINGS.intro.title },
    order: {
      _id: orderId("maja-intro"),
      currency: "SEK",
      paidAt: Date.UTC(2026, 10, 1),
      paymentMethod: "swish",
      refundedOre: 0,
      status: "paid",
      totalOre: 160_000,
    },
    remaining: ["2026-12-16", "2026-12-23", "2026-12-30", "2027-01-06"].map((localDate, index) => ({
      bookingId: bookingId(`maja-intro-${index}`),
      localDate,
      priceOre: 20_000,
      sessionId: fakeId<"sessions">(`intro-${index}`),
      startsAt: SESSIONS.introWednesday.startsAt + index * 7 * 86_400_000,
      timeZone: "Europe/Stockholm",
    })),
    seatCount: 8,
    ...overrides,
  };
}

function OpenDialog(props: {
  detail: OrderDetail;
  onSubmit: (refund: RefundChoice) => Promise<void>;
}) {
  const guard = useFormGuard({ onOpenChange: () => {}, open: true });
  return (
    <CancelOrderDialogView
      detail={props.detail}
      onSubmit={props.onSubmit}
      overlay={{
        close: guard.close,
        guard,
        rootProps: { ...guard.rootProps, onOpenChangeComplete: () => {} },
      }}
    />
  );
}

async function renderDialog(detail: OrderDetail) {
  const onSubmit = vi.fn<(refund: RefundChoice) => Promise<void>>(async () => {});
  const view = await renderWithRouter(<OpenDialog detail={detail} onSubmit={onSubmit} />);
  const dialog = await screen.findByRole("dialog", {
    name: m.order_cancel_title({ name: "Maja Lind" }),
  });
  return Object.assign(view, { dialog: within(dialog), onSubmit });
}

const money = (ore: number) => formatMoney({ currency: "SEK", ore });

test("a course half used: the unused sessions' share is the suggested refund", async () => {
  using view = await renderDialog(orderDetail());

  expect(
    view.dialog.getByText(
      m.order_cancel_body({ count: 4, title: "Intro course, 6 weeks", total: 8 }),
    ),
  ).toBeTruthy();
  expect(view.dialog.getAllByRole("listitem")).toHaveLength(4);
  const unused = view.dialog.getByRole("radio", { name: /\(4\)/ });
  expect(unused.getAttribute("aria-checked")).toBe("true");
  expect(unused.textContent).toContain(money(80_000));
  expect(
    view.dialog.getByRole("radio", { name: new RegExp(m.order_refund_all()) }).textContent,
  ).toContain(money(160_000));

  fireEvent.click(view.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(view.onSubmit).toHaveBeenCalledWith({ amountOre: 80_000, kind: "partial" });
  });
});

test("another amount is checked against what's left, and no refund sends none", async () => {
  using view = await renderDialog(orderDetail());

  fireEvent.click(view.dialog.getByRole("radio", { name: new RegExp(m.order_refund_other()) }));
  const amount = view.dialog.getByLabelText(m.roster_refund_amount_label({ currency: "SEK" }));
  fireEvent.change(amount, { target: { value: "5000" } });
  fireEvent.click(view.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  expect(await view.dialog.findByText(m.roster_refund_amount_invalid())).toBeTruthy();
  expect(view.onSubmit).not.toHaveBeenCalled();

  fireEvent.change(amount, { target: { value: "450" } });
  fireEvent.click(view.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(view.onSubmit).toHaveBeenCalledWith({ amountOre: 45_000, kind: "partial" });
  });

  fireEvent.click(view.dialog.getByRole("radio", { name: new RegExp(m.roster_refund_none()) }));
  fireEvent.click(view.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(view.onSubmit).toHaveBeenLastCalledWith({ kind: "none" });
  });
});

test("a course that hasn't started refunds everything", async () => {
  const detail = orderDetail({ seatCount: 4 });
  using paid = await renderDialog({ ...detail, order: { ...detail.order, totalOre: 80_000 } });
  expect(paid.dialog.queryByRole("radio", { name: /\(4\)/ })).toBeNull();
  fireEvent.click(paid.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(paid.onSubmit).toHaveBeenCalledWith({ kind: "full" });
  });
});

test("an unpaid order has nothing to refund", async () => {
  const detail = orderDetail();
  using unpaid = await renderDialog({
    ...detail,
    order: { ...detail.order, paidAt: null, paymentMethod: "on_site", status: "pending" },
  });
  expect(unpaid.dialog.getByText(m.order_cancel_unpaid())).toBeTruthy();
  expect(unpaid.dialog.queryByRole("radiogroup")).toBeNull();
  fireEvent.click(unpaid.dialog.getByRole("button", { name: m.order_cancel_confirm() }));
  await vi.waitFor(() => {
    expect(unpaid.onSubmit).toHaveBeenCalledWith({ kind: "none" });
  });
});

test("an order with nothing left to cancel just says so", async () => {
  using view = await renderDialog(orderDetail({ remaining: [] }));

  expect(
    view.dialog.getByText(m.order_cancel_nothing({ title: "Intro course, 6 weeks" })),
  ).toBeTruthy();
  expect(view.dialog.queryByRole("button", { name: m.order_cancel_confirm() })).toBeNull();
  expect(view.dialog.getAllByRole("button", { name: m.close() }).length).toBeGreaterThan(0);
});

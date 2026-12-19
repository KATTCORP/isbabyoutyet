// @vitest-environment jsdom
import type { ReceiptSeries, ReceiptSeriesRejection } from "@strongbysofie/backend/src/receipts";
import { fireEvent, screen } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { ReceiptSeriesCard } from "@/components/admin/receipt-series-card";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

const SERIES: ReceiptSeries = { issuedUpTo: 73, next: 74, year: 2026 };

function numberInput() {
  return screen.getByLabelText<HTMLInputElement>(m.admin_receipt_series_label());
}

function type(value: string) {
  fireEvent.change(numberInput(), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: m.admin_receipt_series_save() }));
}

test("the year is fixed, the number starts at the next one, and a higher one is saved", async () => {
  const onSave = vi.fn<(next: number) => Promise<void>>(async () => {});
  using saved = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(<ReceiptSeriesCard onSave={onSave} series={SERIES} />);

  expect(screen.getByText("2026-")).toBeTruthy();
  expect(numberInput().value).toBe("74");
  expect(screen.getByText(m.admin_receipt_series_hint({ number: "2026-074" }))).toBeTruthy();

  type("80");
  expect(screen.getByText(m.admin_receipt_series_hint({ number: "2026-080" }))).toBeTruthy();
  save();
  await vi.waitFor(() => {
    expect(saved).toHaveBeenCalledWith(m.admin_receipt_series_saved({ number: "2026-080" }));
  });
  expect(onSave).toHaveBeenCalledExactlyOnceWith(80);
});

test("a number the site has already used, or no number, is refused before saving", async () => {
  const onSave = vi.fn<(next: number) => Promise<void>>(async () => {});
  using _view = await renderWithRouter(<ReceiptSeriesCard onSave={onSave} series={SERIES} />);

  type("73");
  save();
  expect(
    await screen.findByText(m.admin_receipt_series_taken({ number: "2026-073" })),
  ).toBeTruthy();
  expect(numberInput().getAttribute("aria-invalid")).toBe("true");

  type("7,5");
  save();
  expect(await screen.findByText(m.admin_receipt_series_invalid())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});

test("when the site issued a receipt meanwhile, the backend's refusal is explained", async () => {
  const rejection: ReceiptSeriesRejection = { code: "RECEIPT_NUMBER_TAKEN", issuedUpTo: 75 };
  const onSave = vi.fn<(next: number) => Promise<void>>(async () => {
    throw new ConvexError(rejection);
  });
  using _view = await renderWithRouter(<ReceiptSeriesCard onSave={onSave} series={SERIES} />);

  type("75");
  save();
  expect(
    await screen.findByText(m.admin_receipt_series_taken({ number: "2026-075" })),
  ).toBeTruthy();
});

test("any other failure says to try again", async () => {
  const onSave = vi.fn<(next: number) => Promise<void>>(async () => {
    throw new Error("offline");
  });
  using _view = await renderWithRouter(<ReceiptSeriesCard onSave={onSave} series={SERIES} />);

  save();
  expect(await screen.findByText(m.admin_receipt_series_failed())).toBeTruthy();
});

// @vitest-environment jsdom
import type { Seller, SellerRejection } from "@strongbysofie/backend/src/seller";
import { fireEvent, screen } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import { toast } from "sonner";

import { SettingsView } from "@/components/admin/settings-view";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

type Save = (seller: Seller) => Promise<void>;

function saving() {
  return vi.fn<Save>().mockResolvedValue(undefined);
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(m.admin_settings_save()) }));
}

function invalid(label: string) {
  return screen.getByLabelText(label).getAttribute("aria-invalid") === "true";
}

/** `121212-1212`: the well-known made-up number whose check digit holds. */
function fillSeller() {
  fill(m.admin_settings_name(), " Sofie Exempelsson ");
  fill(m.admin_settings_organisation_number(), "1212121212");
  fill(m.admin_settings_address(), "Exempelgatan 1\n\n211 00 Malmö\n");
}

test("before the details are saved, the page says why they are needed, with the form right there", async () => {
  const onSave = saving();
  using announced = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <SettingsView onSave={onSave} seller={null} testData={false} />,
  );

  expect(document.querySelector("[data-seller-missing]")?.textContent).toBe(
    m.admin_settings_missing(),
  );
  fillSeller();
  save();

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  // Tidied as the backend stores them; approved for F-skatt and no VAT unless changed.
  expect(onSave.mock.calls[0]?.[0]).toStrictEqual({
    addressLines: ["Exempelgatan 1", "211 00 Malmö"],
    approvedForFSkatt: true,
    name: "Sofie Exempelsson",
    organisationNumber: "121212-1212",
    payment: { bankgiro: null, swish: null, termsDays: 10 },
    vat: { registered: false },
  } satisfies Seller);
  await vi.waitFor(() => {
    expect(announced).toHaveBeenCalledWith(m.admin_settings_saved());
  });
});

test("saved details come back to edit, and the VAT rate is asked only of someone registered", async () => {
  const onSave = saving();
  const seller: Seller = {
    addressLines: ["Exempelgatan 1", "211 00 Malmö"],
    approvedForFSkatt: true,
    name: "Sofie Exempelsson",
    organisationNumber: "121212-1212",
    payment: { bankgiro: "5050-1055", swish: null, termsDays: 14 },
    vat: { registered: false },
  };
  using _view = await renderWithRouter(
    <SettingsView onSave={onSave} seller={seller} testData={false} />,
  );

  expect(document.querySelector("[data-seller-missing]")).toBeNull();
  expect(screen.getByLabelText<HTMLTextAreaElement>(m.admin_settings_address()).value).toBe(
    "Exempelgatan 1\n211 00 Malmö",
  );
  expect(screen.queryByLabelText(m.admin_settings_vat_rate())).toBeNull();
  fireEvent.click(screen.getByLabelText(new RegExp(m.admin_settings_f_skatt())));
  fireEvent.click(screen.getByLabelText(new RegExp(`^${m.admin_settings_vat()}`)));
  save();
  expect(await screen.findByText(m.admin_settings_problem_vat_rate())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();

  fill(m.admin_settings_vat_rate(), "6");
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0]).toMatchObject({
    approvedForFSkatt: false,
    // The saved payment details come back and go out again unchanged.
    payment: { bankgiro: "5050-1055", swish: null, termsDays: 14 },
    vat: { ratePercent: 6, registered: true },
  });
});

test("bankgiro and Swish are tidied as the backend stores them, and a bad one is said on its input", async () => {
  const onSave = saving();
  using _view = await renderWithRouter(
    <SettingsView onSave={onSave} seller={null} testData={false} />,
  );
  // Ten days unless she changes it.
  expect(screen.getByLabelText<HTMLInputElement>(m.admin_settings_terms()).value).toBe("10");

  fillSeller();
  fill(m.admin_settings_bankgiro(), "5050-1056");
  fill(m.admin_settings_swish(), "12345");
  fill(m.admin_settings_terms(), "");
  save();
  expect(await screen.findByText(m.admin_settings_problem_bankgiro())).toBeTruthy();
  expect(screen.getByText(m.admin_settings_problem_swish())).toBeTruthy();
  expect(screen.getByText(m.admin_settings_problem_terms())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();

  fill(m.admin_settings_bankgiro(), "50501055");
  fill(m.admin_settings_swish(), "1231234567");
  fill(m.admin_settings_terms(), "30");
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
  expect(onSave.mock.calls[0]?.[0].payment).toStrictEqual({
    bankgiro: "5050-1055",
    swish: "123 123 45 67",
    termsDays: 30,
  });
});

test("a seller with VAT comes back with its rate filled in", async () => {
  const seller: Seller = {
    addressLines: ["Exempelgatan 1"],
    approvedForFSkatt: true,
    name: "Sofie Exempelsson",
    organisationNumber: "121212-1212",
    payment: { bankgiro: null, swish: null, termsDays: 10 },
    vat: { ratePercent: 6, registered: true },
  };
  using _view = await renderWithRouter(
    <SettingsView onSave={saving()} seller={seller} testData={false} />,
  );

  expect(screen.getByLabelText<HTMLInputElement>(m.admin_settings_vat_rate()).value).toBe("6");
});

test("each problem shows on its own input, and nothing is sent", async () => {
  const onSave = saving();
  using _view = await renderWithRouter(
    <SettingsView onSave={onSave} seller={null} testData={false} />,
  );

  fill(m.admin_settings_organisation_number(), "121212-1213");
  save();

  expect(await screen.findByText(m.admin_settings_problem_name())).toBeTruthy();
  expect(screen.getByText(m.admin_settings_problem_organisation_number())).toBeTruthy();
  expect(screen.getByText(m.admin_settings_problem_address())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});

test("what the backend refuses lands on its input, and any other failure says to try again", async () => {
  const rejection: SellerRejection = {
    code: "SELLER_REJECTED",
    problems: ["ORGANISATION_NUMBER_INVALID", "NAME_MISSING"],
  };
  {
    using _view = await renderWithRouter(
      <SettingsView
        onSave={vi.fn<Save>().mockRejectedValue(new ConvexError(rejection))}
        seller={null}
        testData={false}
      />,
    );
    fillSeller();
    save();
    await vi.waitFor(() => {
      expect(invalid(m.admin_settings_organisation_number())).toBe(true);
    });
    expect(invalid(m.admin_settings_name())).toBe(true);
    expect(invalid(m.admin_settings_address())).toBe(false);
  }
  using _view = await renderWithRouter(
    <SettingsView
      onSave={vi.fn<Save>().mockRejectedValue(new Error("socket closed"))}
      seller={null}
      testData={false}
    />,
  );
  fillSeller();
  save();
  expect((await screen.findByRole("alert")).textContent).toBe(m.admin_settings_save_failed());
});

test("the test data button fills in the demo seller without saving, and only where it is offered", async () => {
  const onSave = saving();
  {
    using _view = await renderWithRouter(
      <SettingsView onSave={onSave} seller={null} testData={false} />,
    );
    expect(screen.queryByRole("button", { name: m.test_data_fill() })).toBeNull();
  }
  using _view = await renderWithRouter(<SettingsView onSave={onSave} seller={null} testData />);

  fireEvent.click(screen.getByRole("button", { name: m.test_data_fill() }));
  await vi.waitFor(() => {
    expect(
      screen.getByLabelText<HTMLInputElement>(m.admin_settings_organisation_number()).value,
    ).toBe("000000-0000");
  });
  expect(onSave).not.toHaveBeenCalled();
  save();
  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledOnce();
  });
});

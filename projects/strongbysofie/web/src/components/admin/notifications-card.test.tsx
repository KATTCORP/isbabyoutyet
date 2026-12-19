// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { NotificationsCard } from "@/components/admin/notifications-card";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function bookingSwitch() {
  return screen.getByRole("switch", { name: m.admin_notifications_switch() });
}

/** Turns the switch off and answers the question with the button named `answer`. */
async function turnOffAnswering(answer: string) {
  fireEvent.click(bookingSwitch());
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain(m.admin_notifications_off_title());
  expect(dialog.textContent).toContain(m.admin_notifications_off_body());
  fireEvent.click(within(dialog).getByRole("button", { name: answer }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
}

test("turning the emails off asks first, and saves only on yes", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {});
  using saved = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications onChange={onChange} />,
  );

  expect(screen.getByText(m.admin_notifications_title())).toBeTruthy();
  expect(bookingSwitch().getAttribute("aria-checked")).toBe("true");
  expect(document.querySelector("section")?.id).toBe("notifications");
  expect(onChange).not.toHaveBeenCalled();

  await turnOffAnswering(m.admin_notifications_off_confirm());
  await vi.waitFor(() => {
    expect(saved).toHaveBeenCalledWith(m.admin_notifications_turned_off());
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
});

test("cancelling the question saves nothing and leaves the switch on", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {});
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications onChange={onChange} />,
  );

  await turnOffAnswering(m.admin_notifications_off_cancel());
  expect(onChange).not.toHaveBeenCalled();
  expect(bookingSwitch().getAttribute("aria-checked")).toBe("true");
});

test("turned off, the switch turns them on again without asking", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {});
  using saved = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications={false} onChange={onChange} />,
  );

  expect(bookingSwitch().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(bookingSwitch());

  await vi.waitFor(() => {
    expect(saved).toHaveBeenCalledWith(m.admin_notifications_turned_on());
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("says so when saving fails", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {
    throw new Error("offline");
  });
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications={false} onChange={onChange} />,
  );

  fireEvent.click(bookingSwitch());

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.admin_notifications_failed());
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
});

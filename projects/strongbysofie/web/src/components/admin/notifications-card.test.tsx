// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { NotificationsCard } from "@/components/admin/notifications-card";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

function bookingSwitch() {
  return screen.getByRole("switch", { name: m.admin_notifications_switch() });
}

test("the switch shows the saved setting and turns the emails off", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {});
  using saved = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications onChange={onChange} />,
  );

  expect(screen.getByText(m.admin_notifications_title())).toBeTruthy();
  expect(bookingSwitch().getAttribute("aria-checked")).toBe("true");
  expect(document.querySelector("section")?.id).toBe("notifications");
  fireEvent.click(bookingSwitch());

  await vi.waitFor(() => {
    expect(saved).toHaveBeenCalledWith(m.admin_notifications_turned_off());
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
});

test("turned off, the switch turns them on again, and says so when saving fails", async () => {
  const onChange = vi.fn<(next: boolean) => Promise<void>>(async () => {
    throw new Error("offline");
  });
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <NotificationsCard bookingNotifications={false} onChange={onChange} />,
  );

  expect(bookingSwitch().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(bookingSwitch());

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.admin_notifications_failed());
  });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
});

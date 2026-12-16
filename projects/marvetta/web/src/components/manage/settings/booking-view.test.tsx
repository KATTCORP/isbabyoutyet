// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { BookingView } from "@/components/manage/settings/booking-view";
import type { SettingsInput } from "@/components/manage/settings/settings-ui";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";
import { settingsFixture, studioDoc } from "@/test/studioFixtures";

function renderBooking(opts: { changingState: boolean; live: boolean; paused: boolean }) {
  const onSave = vi.fn<(settings: SettingsInput) => Promise<void>>().mockResolvedValue(undefined);
  const onSetBookingState = vi.fn<(state: "open" | "paused") => void>();
  const onSetLive = vi.fn<(live: boolean) => void>();
  const studio = studioDoc({
    bookingState: opts.paused ? "paused" : "open",
    live: opts.live,
  });
  return renderWithRouter(
    <BookingView
      changingLive={false}
      changingState={opts.changingState}
      onSave={onSave}
      onSetBookingState={onSetBookingState}
      onSetLive={onSetLive}
      settings={settingsFixture({ studio })}
    />,
  ).then((view) => Object.assign(view, { onSave, onSetBookingState, onSetLive }));
}

test("a hidden page can be made live during early access, and hidden again", async () => {
  {
    using view = await renderBooking({ changingState: false, live: false, paused: false });
    expect(screen.getByText(m.settings_live_off())).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.settings_live_make_live() }));
    expect(view.onSetLive).toHaveBeenCalledExactlyOnceWith(true);
  }
  using view = await renderBooking({ changingState: false, live: true, paused: false });
  expect(screen.getByText(m.settings_live_on())).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.settings_live_hide() }));
  expect(view.onSetLive).toHaveBeenCalledExactlyOnceWith(false);
});

function hours() {
  return screen.getByLabelText<HTMLInputElement>(m.settings_window_label());
}

test("the cancellation window explains itself as it changes, and saves", async () => {
  using view = await renderBooking({ changingState: false, live: false, paused: false });

  expect(hours().value).toBe("24");
  expect(screen.getByText(m.settings_window_summary({ hours: 24 }))).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: m.settings_window_hours({ hours: 24 }) })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  fireEvent.click(screen.getByRole("button", { name: m.settings_window_hours({ hours: 0 }) }));
  expect(screen.getByText(m.settings_window_summary_zero())).toBeTruthy();

  fireEvent.change(hours(), { target: { value: "400" } });
  expect(screen.getByText(m.settings_window_invalid())).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));
  await vi.waitFor(() => {
    expect(screen.getAllByText(m.settings_window_invalid())).toHaveLength(2);
  });
  expect(view.onSave).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.settings_window_hours({ hours: 48 }) }));
  fireEvent.click(screen.getByRole("button", { name: m.settings_save() }));
  await vi.waitFor(() => {
    expect(view.onSave).toHaveBeenCalledOnce();
  });
  expect(view.onSave.mock.calls[0]?.[0]).toMatchObject({
    accent: "clay",
    cancellationWindowHours: 48,
    theme: "fightnight",
  });
});

test("pausing booking asks first", async () => {
  using view = await renderBooking({ changingState: false, live: false, paused: false });

  expect(screen.getByText(m.settings_booking_open())).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.settings_booking_pause() }));
  expect(await screen.findByRole("alertdialog")).toBeTruthy();
  expect(view.onSetBookingState).not.toHaveBeenCalled();

  const confirm = screen
    .getAllByRole("button", { name: m.settings_booking_pause() })
    .find((button) => button.closest("[role=alertdialog]"));
  fireEvent.click(confirm!);
  expect(view.onSetBookingState).toHaveBeenCalledWith("paused");
  await vi.waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

test("a paused studio explains what clients see and opens again in one click", async () => {
  using view = await renderBooking({ changingState: false, live: false, paused: true });

  expect(screen.getByText(m.settings_booking_paused())).toBeTruthy();
  expect(screen.getByText(m.settings_booking_paused_body())).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.settings_booking_resume() }));
  expect(view.onSetBookingState).toHaveBeenCalledWith("open");
});

test("the booking switch is busy while it changes", async () => {
  using _view = await renderBooking({ changingState: true, live: false, paused: true });

  const button = screen.getByRole("button", { name: new RegExp(m.settings_booking_resume()) });
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.hasAttribute("disabled")).toBe(true);
});

// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { CalendarFeedCard } from "@/components/admin/calendar-feed-card";
import { adminCalendarLinks } from "@/lib/admin-calendar";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

const LINKS = adminCalendarLinks({
  siteUrl: "https://strongbysofie.se",
  token: "q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv",
});

test("without an address, the card offers to make one", async () => {
  const onRotate = vi.fn<() => Promise<void>>(async () => {});
  using created = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(<CalendarFeedCard links={null} onRotate={onRotate} />);

  expect(screen.getByText(m.admin_calendar_none())).toBeTruthy();
  expect(screen.queryByLabelText(m.admin_calendar_link_label())).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: m.admin_calendar_create() }));

  await vi.waitFor(() => {
    expect(created).toHaveBeenCalledWith(m.admin_calendar_created());
  });
  expect(onRotate).toHaveBeenCalledOnce();
});

test("with an address: Google Kalender opens Google's add-by-URL page filled in and copies it, or webcal://, or copy it", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  using _restore = {
    [Symbol.dispose]: () => {
      vi.unstubAllGlobals();
    },
  } satisfies Disposable;
  using copied = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(
    <CalendarFeedCard links={LINKS} onRotate={async () => {}} />,
  );

  expect(screen.getByLabelText<HTMLInputElement>(m.admin_calendar_link_label()).value).toBe(
    LINKS.https,
  );
  // Google: its add-by-URL page in a new tab, the webcal:// address filled in (and copied too).
  const google = screen.getByRole("link", { name: m.calendar_google() });
  expect(google.getAttribute("href")).toBe(
    "https://calendar.google.com/calendar/u/0/r/settings/addbyurl?cid=webcal%3A%2F%2Fstrongbysofie.se%2Fcalendar%2Fadmin%2Fq7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv.ics",
  );
  expect(google.getAttribute("target")).toBe("_blank");
  expect(screen.getByText(m.admin_calendar_google_hint())).toBeTruthy();
  expect(screen.getByRole("link", { name: m.calendar_other() }).getAttribute("href")).toBe(
    LINKS.webcal,
  );
  // Only subscriptions: nothing to download, no calendar/r?cid= link, no one-off Google event.
  expect(
    Array.from(document.querySelectorAll("a"), (link) => link.getAttribute("href") ?? ""),
  ).toEqual([LINKS.google, LINKS.webcal]);

  // jsdom doesn't open the tab: the click only runs our copy.
  google.addEventListener("click", (event) => {
    event.preventDefault();
  });
  fireEvent.click(google);
  await vi.waitFor(() => {
    expect(copied).toHaveBeenCalledWith(m.admin_calendar_google_copied());
  });
  expect(writeText).toHaveBeenCalledWith(LINKS.https);

  fireEvent.click(screen.getByRole("button", { name: m.admin_calendar_copy() }));
  await vi.waitFor(() => {
    expect(copied).toHaveBeenCalledWith(m.admin_calendar_copied());
  });
  expect(writeText).toHaveBeenCalledTimes(2);
});

test("changing the address asks first, and says so when it fails", async () => {
  const onRotate = vi.fn<() => Promise<void>>(async () => {
    throw new Error("offline");
  });
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  using _view = await renderWithRouter(<CalendarFeedCard links={LINKS} onRotate={onRotate} />);

  fireEvent.click(screen.getByRole("button", { name: m.admin_calendar_rotate() }));
  await vi.waitFor(() => {
    expect(screen.getByText(m.admin_calendar_rotate_body())).toBeTruthy();
  });
  expect(onRotate).not.toHaveBeenCalled();
  const buttons = screen.getAllByRole("button", { name: m.admin_calendar_rotate() });
  const confirm = buttons.at(-1);
  if (!confirm) {
    throw new Error("no confirm button");
  }
  fireEvent.click(confirm);

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.admin_calendar_failed());
  });
  expect(onRotate).toHaveBeenCalledOnce();
});

test("a confirmed change makes one new address, then the dialog closes", async () => {
  const onRotate = vi.fn<() => Promise<void>>(async () => {});
  using rotated = vi.spyOn(toast, "success").mockImplementation(() => "");
  using _view = await renderWithRouter(<CalendarFeedCard links={LINKS} onRotate={onRotate} />);

  fireEvent.click(screen.getByRole("button", { name: m.admin_calendar_rotate() }));
  await vi.waitFor(() => {
    expect(screen.getByText(m.admin_calendar_rotate_body())).toBeTruthy();
  });
  const confirm = screen.getAllByRole("button", { name: m.admin_calendar_rotate() }).at(-1);
  if (!confirm) {
    throw new Error("no confirm button");
  }
  fireEvent.click(confirm);

  await vi.waitFor(() => {
    expect(rotated).toHaveBeenCalledWith(m.admin_calendar_rotated());
  });
  await vi.waitFor(() => {
    expect(screen.queryByText(m.admin_calendar_rotate_body())).toBeNull();
  });
  expect(onRotate).toHaveBeenCalledOnce();
});

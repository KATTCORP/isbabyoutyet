// @vitest-environment jsdom
import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen, within } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import { VenueFormView, VenuesView } from "@/components/admin/venues-view";
import type { VenueActions } from "@/components/admin/venues-view";
import type { AdminVenue } from "@/lib/venues";
import { m } from "@/paraglide/messages";
import { venueId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const GYM: AdminVenue = {
  _id: venueId("venue-gym"),
  address: "Barkgatan 9",
  city: "Malmö",
  courses: 4,
  isDefault: true,
  name: "Malmö Muay Thai",
  updatedAt: 0,
};

const PARK: AdminVenue = {
  _id: venueId("venue-park"),
  address: "Pildammsvägen 1",
  city: "Malmö",
  courses: 0,
  isDefault: false,
  name: "Pildammsparken",
  updatedAt: 0,
};

function actions(): VenueActions & {
  onDelete: ReturnType<typeof vi.fn<VenueActions["onDelete"]>>;
  onMakeDefault: ReturnType<typeof vi.fn<VenueActions["onMakeDefault"]>>;
} {
  return {
    onDelete: vi.fn<VenueActions["onDelete"]>().mockResolvedValue(undefined),
    onMakeDefault: vi.fn<VenueActions["onMakeDefault"]>().mockResolvedValue(undefined),
  };
}

function card(id: string) {
  const element = document.querySelector<HTMLElement>(`[data-venue="${id}"]`);
  if (!element) {
    throw new Error(`expected the venue ${id}`);
  }
  return within(element);
}

test("the venues list the default first, with its courses, and each leads to its editor", async () => {
  using _view = await renderWithRouter(<VenuesView actions={actions()} venues={[GYM, PARK]} />);

  const gym = card(GYM._id);
  expect(gym.getByText(m.admin_venues_default())).toBeTruthy();
  expect(gym.getByText(/Kurser här: 4/)).toBeTruthy();
  expect(gym.getByRole("link", { name: m.admin_venues_edit() }).getAttribute("href")).toBe(
    "/admin/venues/venue-gym",
  );
  expect(screen.getByRole("link", { name: m.admin_venues_new() }).getAttribute("href")).toBe(
    "/admin/venues/new",
  );
});

test("the default and a venue courses are at offer no delete; an unused one does", async () => {
  const handlers = actions();
  const inUse: AdminVenue = { ...PARK, courses: 2 };
  {
    using _view = await renderWithRouter(<VenuesView actions={handlers} venues={[GYM, inUse]} />);
    expect(card(GYM._id).queryByRole("button", { name: m.admin_venues_delete() })).toBeNull();
    expect(card(PARK._id).queryByRole("button", { name: m.admin_venues_delete() })).toBeNull();
    expect(card(PARK._id).getByText(m.admin_venues_in_use({ count: 2 }))).toBeTruthy();
  }
  using _view = await renderWithRouter(<VenuesView actions={handlers} venues={[GYM, PARK]} />);

  fireEvent.click(card(PARK._id).getByRole("button", { name: m.admin_venues_delete() }));
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: m.admin_delete_confirm() }));

  await vi.waitFor(() => {
    expect(handlers.onDelete).toHaveBeenCalledWith(PARK._id);
  });
});

test("another venue can be made the default", async () => {
  const handlers = actions();
  using _view = await renderWithRouter(<VenuesView actions={handlers} venues={[GYM, PARK]} />);

  expect(card(GYM._id).queryByRole("button", { name: m.admin_venues_make_default() })).toBeNull();
  fireEvent.click(card(PARK._id).getByRole("button", { name: m.admin_venues_make_default() }));

  await vi.waitFor(() => {
    expect(handlers.onMakeDefault).toHaveBeenCalledWith(PARK._id);
  });
});

test("without venues the page says what to do", async () => {
  using _view = await renderWithRouter(<VenuesView actions={actions()} venues={[]} />);

  expect(screen.getByText(m.admin_venues_empty_title())).toBeTruthy();
  expect(screen.getByRole("link", { name: m.admin_venues_new() })).toBeTruthy();
});

type Save = (venue: CourseVenue) => Promise<void>;

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("a new venue needs a name, an address and a city, and is saved as typed", async () => {
  const onSave = vi.fn<Save>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <VenueFormView
      courseCount={0}
      onSave={onSave}
      submitLabel={m.admin_venue_create()}
      title={m.admin_venue_new_title()}
      venue={null}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: m.admin_venue_create() }));
  expect(await screen.findByText(m.admin_venue_problem_name())).toBeTruthy();
  expect(screen.getByText(m.admin_venue_problem_address())).toBeTruthy();
  expect(screen.getByText(m.admin_venue_problem_city())).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();

  fill(m.admin_course_venue_name(), "Pildammsparken");
  fill(m.admin_course_venue_address(), "Pildammsvägen 1");
  fill(m.admin_course_venue_city(), "Malmö");
  fireEvent.click(screen.getByRole("button", { name: m.admin_venue_create() }));

  await vi.waitFor(() => {
    expect(onSave).toHaveBeenCalledWith({
      address: "Pildammsvägen 1",
      city: "Malmö",
      name: "Pildammsparken",
    });
  });
});

test("editing a venue says every course there follows, and what the backend refuses lands on its input", async () => {
  const onSave = vi
    .fn<Save>()
    .mockRejectedValue(new ConvexError({ code: "VENUE_REJECTED", problems: ["CITY_MISSING"] }));
  using _view = await renderWithRouter(
    <VenueFormView
      courseCount={4}
      onSave={onSave}
      submitLabel={m.admin_venue_save()}
      title={m.admin_venue_edit_title()}
      venue={GYM}
    />,
  );

  expect(screen.getByRole("note").textContent).toBe(m.admin_venue_edit_courses({ count: 4 }));
  expect(screen.getByLabelText<HTMLInputElement>(m.admin_course_venue_address()).value).toBe(
    "Barkgatan 9",
  );
  fill(m.admin_course_venue_address(), "Bergsgatan 20");
  fireEvent.click(screen.getByRole("button", { name: m.admin_venue_save() }));

  expect(await screen.findByText(m.admin_venue_problem_city())).toBeTruthy();
  expect(onSave).toHaveBeenCalledWith({
    address: "Bergsgatan 20",
    city: "Malmö",
    name: "Malmö Muay Thai",
  });
});

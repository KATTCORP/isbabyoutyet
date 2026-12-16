// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { DemoView } from "@/components/marketing/demo-view";
import { BookingShot, ClientsShot } from "@/components/marketing/product-shots";
import { m } from "@/paraglide/messages";
import { renderWithRouter } from "@/test/renderWithRouter";

test("the booking shot is the real booking form, which goes nowhere", async () => {
  using _view = await renderWithRouter(<BookingShot className="" locale="en-GB" />);

  const shot = screen.getByRole("img", { name: m.mk_shot_booking({ studio: "Kraft Muay Thai" }) });
  // Hidden from assistive tech as a whole; query inside it directly.
  const form = shot.querySelector("form")!;
  fireEvent.change(form.querySelector('input[autocomplete="name"]')!, {
    target: { value: "Maja" },
  });
  fireEvent.change(form.querySelector('input[type="email"]')!, {
    target: { value: "maja@example.com" },
  });
  fireEvent.submit(form);

  await vi.waitFor(() => {
    expect(form.querySelector('button[type="submit"]')?.getAttribute("aria-busy")).toBe("false");
  });
  expect(shot.textContent).toContain("Muay Thai for beginners");
});

test("the clients shot is the real client list, with handlers that do nothing", async () => {
  using _view = await renderWithRouter(<ClientsShot className="" />);

  const shot = screen.getByRole("img", { name: m.mk_shot_clients() });
  const sort = shot.querySelector("select")!;
  fireEvent.change(sort, { target: { value: "name" } });
  expect(shot.textContent).toContain("Maja Lindgren");
});

test("in production the demo tour has no test-account sign-in", async () => {
  const onDemoSignIn = vi.fn(async () => {});
  using _view = await renderWithRouter(
    <DemoView demoLogin={false} locale="en-GB" onDemoSignIn={onDemoSignIn} />,
  );

  expect(screen.queryByRole("heading", { name: m.mk_demo_login_title() })).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.mk_demo_page_title());
});

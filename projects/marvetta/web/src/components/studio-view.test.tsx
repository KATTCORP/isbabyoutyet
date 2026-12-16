// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { StudioView } from "@/components/studio-view";
import { m } from "@/paraglide/messages";

function renderStudio(signingOut: boolean) {
  const onSignOut = vi.fn<() => void>();
  render(
    <StudioView
      email="sophie@example.com"
      name="Sophie"
      onSignOut={onSignOut}
      signingOut={signingOut}
    />,
  );
  return Object.assign({ onSignOut }, { [Symbol.dispose]: cleanup });
}

test("the studio says who is signed in and signs out on request", () => {
  using view = renderStudio(false);

  expect(screen.getByText(m.studio_signed_in_as({ name: "Sophie" }))).toBeTruthy();
  expect(screen.getByText("sophie@example.com")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.sign_out_button() }));
  expect(view.onSignOut).toHaveBeenCalledOnce();
});

test("the sign-out button is busy while signing out", () => {
  using _view = renderStudio(true);

  // The spinner adds its own label to the button's accessible name.
  const button = screen.getByRole("button");
  expect(button.textContent).toContain(m.sign_out_button());
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.hasAttribute("disabled")).toBe(true);
});

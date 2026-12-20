import { fireEvent } from "@testing-library/react";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { UserFacingError } from "@/lib/user-facing-error";
import { renderWithTestRouter } from "@/test/renderWithTestRouter";

/** What a failing submit can throw: one the app wrote for the person, or anything else. */
type SubmitFailure = Error | { failed: true };

type Outcome = { logged: boolean; toast: unknown };

/** A form whose submit throws `error`, under `renderWithTestRouter`'s `AppFormProvider`. */
function ThrowingForm(props: { error: SubmitFailure }) {
  const form = useStandardForm({ defaultValues: {}, schema: z.object({}), unsaved: "lose" });
  return (
    <Form
      confirm={null}
      form={form}
      handleSubmit={async () => {
        throw props.error;
      }}
    >
      <SubmitButton>Send</SubmitButton>
    </Form>
  );
}

async function submitThrowing(error: SubmitFailure): Promise<Outcome> {
  using toastError = vi.spyOn(toast, "error").mockReturnValue("toast-id");
  using consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  await using view = await renderWithTestRouter(<ThrowingForm error={error} />);
  fireEvent.click(view.getByRole("button", { name: "Send" }));
  await vi.waitFor(() => {
    expect(toastError).toHaveBeenCalledTimes(1);
  });
  return {
    logged: consoleError.mock.calls.some((call) => call[0] === error),
    toast: toastError.mock.calls[0]?.[0],
  };
}

test("a UserFacingError shows its own message", async () => {
  expect(await submitThrowing(new UserFacingError("Your session has expired."))).toEqual({
    logged: false,
    toast: "Your session has expired.",
  });
});

test("any other error shows the generic message and is reported", async () => {
  expect(await submitThrowing(new TypeError("Failed to fetch"))).toEqual({
    logged: true,
    toast: "Something went wrong. Try again.",
  });
  expect(await submitThrowing({ failed: true })).toEqual({
    logged: true,
    toast: "Something went wrong. Try again.",
  });
});

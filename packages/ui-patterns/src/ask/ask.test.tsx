import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { Ask } from "./ask.js";
import type { Question } from "./ask.js";

/**
 * Renders an `Ask` behind a "Save" button, with a native `<dialog>` as the
 * modal: "Confirm" answers `true`, and the dialog's own close path (its
 * "Close" button, as Esc would) answers `false`. Keeps every `ask()` it
 * started, in order, and every `Question` the modal rendered with, latest last.
 */
function renderAsk() {
  const asked: Array<Promise<boolean | undefined>> = [];
  const questions: Array<Question<boolean>> = [];
  const view = render(
    <Ask<boolean>
      renderModal={(question) => {
        questions.push(question);
        return (
          <dialog
            aria-label="Are you sure?"
            onClose={() => {
              question.answer(false);
            }}
            open={question.open}
          >
            <button
              onClick={() => {
                question.answer(true);
              }}
              type="button"
            >
              Confirm
            </button>
            <form method="dialog">
              <button type="submit">Close</button>
            </form>
          </dialog>
        );
      }}
    >
      {(ask) => (
        <button
          onClick={() => {
            asked.push(ask());
          }}
          type="button"
        >
          Save
        </button>
      )}
    </Ask>,
  );
  return Object.assign(view, {
    asked,
    questions,
    [Symbol.asyncDispose]: async () => {
      cleanup();
    },
  });
}

function askNow() {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

test("ask() shows the modal and resolves with the answer it gets, then hides it", async () => {
  await using view = renderAsk();
  expect(screen.queryByRole("dialog")).toBeNull();

  askNow();
  fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

  await expect(view.asked[0]).resolves.toBe(true);
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

test("the modal's own close path answers through it", async () => {
  await using view = renderAsk();

  askNow();
  const dialog = await screen.findByRole("dialog");
  // jsdom has no form-method="dialog" closing, so fire the close the browser would.
  fireEvent(dialog, new Event("close"));

  await expect(view.asked[0]).resolves.toBe(false);
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

test("a newer question resolves the earlier one undefined, and only the newer gets the answer", async () => {
  await using view = renderAsk();

  askNow();
  await screen.findByRole("dialog");
  act(() => {
    askNow();
  });

  await expect(view.asked[0]).resolves.toBeUndefined();
  fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
  await expect(view.asked[1]).resolves.toBe(true);
});

test("unmounting with a question open resolves it undefined", async () => {
  await using view = renderAsk();

  askNow();
  await screen.findByRole("dialog");
  view.unmount();

  await expect(view.asked[0]).resolves.toBeUndefined();
});

test("two asks in one batch resolve the first undefined, and the second gets the answer", async () => {
  await using view = renderAsk();

  act(() => {
    askNow();
    askNow();
  });

  await expect(view.asked[0]).resolves.toBeUndefined();
  fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
  await expect(view.asked[1]).resolves.toBe(true);
});

test("unmounting before the question ever rendered resolves it undefined", async () => {
  await using view = renderAsk();

  act(() => {
    askNow();
    view.unmount();
  });

  await expect(view.asked[0]).resolves.toBeUndefined();
});

test("answering a question that already ended does nothing", async () => {
  await using view = renderAsk();

  askNow();
  fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
  await expect(view.asked[0]).resolves.toBe(true);
  const ended = view.questions.at(-2);
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  askNow();
  await screen.findByRole("dialog");
  act(() => {
    ended?.answer(false);
    view.questions.at(-1)?.answer(true);
  });
  await expect(view.asked[1]).resolves.toBe(true);
});

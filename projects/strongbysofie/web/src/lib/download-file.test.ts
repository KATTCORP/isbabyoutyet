// @vitest-environment jsdom
import { expect, test, vi } from "vitest";

import { downloadTextFile } from "@/lib/download-file";

test("a file is saved through a link to a blob, which is let go of afterwards", async () => {
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:made-here");
  const revokeObjectURL = vi.fn<(url: string) => void>();
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
  const restoreGlobals: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
  using _globals = restoreGlobals;
  const clickedLinks: Array<HTMLAnchorElement> = [];
  // The link is on the page when it is clicked.
  using _click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
    clickedLinks.push(...document.querySelectorAll("a"));
  });

  downloadTextFile({ filename: "bokningar.csv", mimeType: "text/csv;charset=utf-8", text: "a;b" });

  const [blob] = createObjectURL.mock.calls[0] ?? [];
  expect(blob?.type).toBe("text/csv;charset=utf-8");
  expect(await blob?.text()).toBe("a;b");
  const [link] = clickedLinks;
  expect(link?.getAttribute("href")).toBe("blob:made-here");
  expect(link?.download).toBe("bokningar.csv");
  // The link is gone from the page, and so is the blob.
  expect(document.querySelector("a")).toBeNull();
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:made-here");
});

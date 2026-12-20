import { QueryClientProvider, dehydrate, getData, prefetch } from "@raf-query/react";
import { act } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { makeResource } from "@isbabyoutyet/backend/convex/test.resource";
import { browserPushCapabilityQuery } from "@/lib/browser-push-capability";
import { seedBrowserPushCapability } from "@/test/browserPush";
import { stubNoWindowResource } from "@/test/stubJsdomWindow";
import { loadQuery } from "@/test/loadQuery";
import { stubQueryClientResource } from "@/test/stubQueryClient";
import { useBrowserPushCapability } from "./use-browser-push-capability";

test("the server renders push capability as pending without detecting or sending it", async () => {
  using _window = stubNoWindowResource();
  await using stub = stubQueryClientResource(
    async (query) => {
      throw new Error(`unexpected query ${getFunctionName(query)}`);
    },
    { isServer: true },
  );
  // The loader's prefetch: an `ssr: false` query's handle, not started.
  const handle = await loadQuery(
    stub.queryClient,
    prefetch(browserPushCapabilityQuery, "baby-smith"),
  );
  const rendered: Array<ReturnType<typeof useBrowserPushCapability>> = [];
  function Probe() {
    rendered.push(useBrowserPushCapability(handle));
    return null;
  }

  renderToString(
    createElement(QueryClientProvider, { client: stub.queryClient }, createElement(Probe)),
  );
  await new Promise((resolve) => setTimeout(resolve, 10));

  expect(rendered.map((result) => result[0])).toEqual([null]);
  expect(getData(stub.queryClient, browserPushCapabilityQuery, "baby-smith")).toBeUndefined();
  // The browser detects it itself once it renders.
  expect(dehydrate(stub.queryClient).entries).toEqual([]);
});

test("hydrates as pending even when detection finished before React got there", async () => {
  // The server's HTML: detection never runs there.
  const serverHtml = await (async () => {
    using _window = stubNoWindowResource();
    await using stub = stubQueryClientResource(
      async (query) => {
        throw new Error(`unexpected query ${getFunctionName(query)}`);
      },
      { isServer: true },
    );
    const handle = await loadQuery(
      stub.queryClient,
      prefetch(browserPushCapabilityQuery, "baby-smith"),
    );
    return renderToString(
      createElement(
        QueryClientProvider,
        { client: stub.queryClient },
        createElement(CapabilityProbe, { handle }),
      ),
    );
  })();
  expect(serverHtml).toBe("<span>pending</span>");

  // The browser: a ready service worker answered before hydration reached
  // the component.
  await using stub = stubQueryClientResource(async (query) => {
    throw new Error(`unexpected query ${getFunctionName(query)}`);
  });
  const handle = await seedBrowserPushCapability(stub.queryClient, {
    babyRef: "baby-smith",
    capability: { kind: "unsubscribed" },
  });
  const container = document.createElement("div");
  container.innerHTML = serverHtml;
  document.body.append(container);
  await using _container = makeResource({}, () => {
    container.remove();
  });

  const mismatches: Array<unknown> = [];
  const root = await act(() =>
    hydrateRoot(
      container,
      createElement(
        QueryClientProvider,
        { client: stub.queryClient },
        createElement(CapabilityProbe, { handle }),
      ),
      {
        onRecoverableError: (error) => {
          mismatches.push(error);
        },
      },
    ),
  );
  await using _root = makeResource({}, () => {
    act(() => {
      root.unmount();
    });
  });

  expect(mismatches).toEqual([]);
  expect(container.textContent).toBe("unsubscribed");
});

function CapabilityProbe(props: { handle: Parameters<typeof useBrowserPushCapability>[0] }) {
  const [capability] = useBrowserPushCapability(props.handle);
  return createElement("span", null, capability?.kind ?? "pending");
}

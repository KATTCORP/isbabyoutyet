import type { QueryHandle } from "@raf-query/react";
import { useQuery } from "@raf-query/react";
import {
  adminBrowserPushCapabilityQuery,
  browserPushCapabilityQuery,
} from "@/lib/browser-push-capability";
import { useHydrated } from "@/lib/use-hydrated";

/** A loader's handle on {@link browserPushCapabilityQuery}. */
export type BrowserPushHandle = QueryHandle<typeof browserPushCapabilityQuery>;

/** A loader's handle on {@link adminBrowserPushCapabilityQuery}. */
export type AdminBrowserPushHandle = QueryHandle<typeof adminBrowserPushCapabilityQuery>;

/**
 * This device's push capability for a baby page, without suspending: `null`
 * while detection runs (it can wait seconds on the service worker), and on
 * the server, which never detects (`ssr: false`).
 *
 * Also `null` while hydrating. The server always renders it pending, but
 * detection can finish before React hydrates the component (a ready service
 * worker answers in milliseconds), and raf-query hands hydration the live
 * state rather than the server's. Rendering the answer then would not match
 * the server HTML.
 */
export function useBrowserPushCapability(handle: BrowserPushHandle) {
  const [capability, state] = useQuery(browserPushCapabilityQuery, handle);
  const hydrated = useHydrated();
  return [
    hydrated && capability.status === "fulfilled" ? capability.value : null,
    state.refetch,
  ] as const;
}

/** Like `useBrowserPushCapability`, for the admin new-baby push on this device. */
export function useAdminBrowserPushCapability(handle: AdminBrowserPushHandle) {
  const [capability, state] = useQuery(adminBrowserPushCapabilityQuery, handle);
  const hydrated = useHydrated();
  return [
    hydrated && capability.status === "fulfilled" ? capability.value : null,
    state.refetch,
  ] as const;
}

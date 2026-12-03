import { StatsigClient } from "@statsig/js-client";
import { SessionReplay } from "@statsig/session-replay";

/** Loaded only after visitor eligibility and analytics consent are established. */
export function createStatsigRuntime(sdkKey: string, isAllowed: () => boolean) {
  let client: StatsigClient | null = null;
  let replay: SessionReplay | null = null;
  let initialization: ReturnType<StatsigClient["initializeAsync"]> | null = null;
  let active = false;
  let disposed = false;
  let lastPage: string | null = null;

  function pause() {
    active = false;
    lastPage = null;
    // Disable logging first: stopping replay must not upload buffered data after
    // consent is revoked or an admin session becomes present.
    client?.updateRuntimeOptions({ loggingEnabled: "disabled", disableStorage: true });
    replay?.stopRecording();
  }

  async function start() {
    if (disposed || !isAllowed()) return;
    active = true;
    if (!client) {
      client = new StatsigClient(sdkKey, {}, {
        environment: { tier: process.env.NODE_ENV === "production" ? "production" : "development" },
        includeCurrentPageUrlWithEvents: false,
      });
      initialization = client.initializeAsync();
    }
    await initialization;
    if (disposed || !active || !isAllowed()) { pause(); return; }
    client.updateRuntimeOptions({ loggingEnabled: "browser-only", disableStorage: false });
    if (!replay) {
      replay = new SessionReplay(client, {
        rrwebConfig: {
          maskAllInputs: true,
          blockClass: "rr-block",
          blockSelector: "form, [contenteditable], [data-session-replay-block]",
          maskTextSelector: "[data-private], #comments",
          recordCanvas: false,
          recordCrossOriginIframes: false,
          recordAfter: "DOMContentLoaded",
        },
      });
    } else {
      replay.startRecording();
    }
  }

  function pageView(path: string) {
    if (!active || disposed || !isAllowed() || !client || lastPage === path) return;
    lastPage = path;
    client.logEvent("page_view", undefined, { path });
  }

  function productClick(productId: string, productTitle: string, path: string) {
    if (!active || disposed || !isAllowed() || !client) return;
    client.logEvent("amazon_product_click", productId, {
      product_id: productId,
      product_title: productTitle,
      path,
    });
    void client.flush().catch(() => {});
  }

  function dispose() {
    disposed = true;
    pause();
    void client?.shutdown().catch(() => {});
  }

  return { start, pause, pageView, productClick, dispose };
}

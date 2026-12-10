"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import { ADMIN_SESSION_EVENT } from "@/lib/admin-session";
import { MEMBER_SESSION_EVENT } from "@/lib/member-session";
import {
  applyAdsSuppressionClass,
  shouldSuppressAds,
} from "@/lib/ads-suppression";

export const ADSENSE_READY_EVENT = "grandma-recipe-adsense-ready";

function injectPreconnect(href: string) {
  if (document.querySelector(`link[data-adsense-preconnect="${href}"]`)) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = href;
  link.crossOrigin = "anonymous";
  link.dataset.adsensePreconnect = href;
  document.head.appendChild(link);
}

function loadAdSenseScript() {
  if (document.getElementById("adsense-script")) {
    window.dispatchEvent(new Event(ADSENSE_READY_EVENT));
    return;
  }

  injectPreconnect("https://pagead2.googlesyndication.com");
  injectPreconnect("https://googleads.g.doubleclick.net");

  const script = document.createElement("script");
  script.id = "adsense-script";
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
  script.onload = () => {
    window.dispatchEvent(new Event(ADSENSE_READY_EVENT));
  };
  document.head.appendChild(script);
}

/**
 * Loads AdSense after idle for public visitors only.
 * Admins and signed-in members never get the AdSense script or visible units.
 *
 * Google Consent Mode still applies for public visitors
 * (see AdSenseConsent + cookie banner).
 */
export function AdSenseLoader() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    let timer: number | undefined;

    const clearPending = () => {
      const idleWindow = window as Window & {
        cancelIdleCallback?: (handle: number) => void;
      };
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
      idleId = undefined;
      timer = undefined;
    };

    const startLoad = () => {
      if (cancelled || shouldSuppressAds()) return;
      loadAdSenseScript();
    };

    const scheduleLoad = () => {
      clearPending();
      const suppress = applyAdsSuppressionClass();
      if (suppress || cancelled) return;

      const idleWindow = window as Window & {
        requestIdleCallback?: (
          callback: IdleRequestCallback,
          options?: IdleRequestOptions,
        ) => number;
      };

      if (typeof idleWindow.requestIdleCallback === "function") {
        idleId = idleWindow.requestIdleCallback(startLoad, { timeout: 2500 });
        return;
      }
      timer = window.setTimeout(startLoad, 1200);
    };

    const onSessionChange = () => {
      const suppress = applyAdsSuppressionClass();
      if (suppress) {
        clearPending();
        return;
      }
      scheduleLoad();
    };

    scheduleLoad();
    window.addEventListener(ADMIN_SESSION_EVENT, onSessionChange);
    window.addEventListener(MEMBER_SESSION_EVENT, onSessionChange);
    window.addEventListener("storage", onSessionChange);

    return () => {
      cancelled = true;
      clearPending();
      window.removeEventListener(ADMIN_SESSION_EVENT, onSessionChange);
      window.removeEventListener(MEMBER_SESSION_EVENT, onSessionChange);
      window.removeEventListener("storage", onSessionChange);
    };
  }, [pathname]);

  return null;
}

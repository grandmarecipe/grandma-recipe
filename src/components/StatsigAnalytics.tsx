"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { COOKIE_CONSENT_EVENT, getStoredConsent } from "@/lib/cookie-consent";
import { ADMIN_SESSION_EVENT, ADMIN_SESSION_STORAGE_KEY, hasAdminSession } from "@/lib/admin-session";
import type { createStatsigRuntime } from "@/lib/statsig-runtime";

export function StatsigAnalytics() {
  const pathname = usePathname();
  const reconcileRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const sdkKey = process.env.NEXT_PUBLIC_STATSIG_CLIENT_KEY;
    let disposed = false;
    let runtime: ReturnType<typeof createStatsigRuntime> | null = null;

    const isAllowed = () => !disposed
      && !/^\/(?:admin|api)(?:\/|$)/i.test(window.location.pathname)
      && !hasAdminSession()
      && getStoredConsent()?.analytics === true;

    const reconcile = () => {
      if (!isAllowed()) { runtime?.pause(); return; }
      if (!sdkKey) return;
      void (async () => {
        const { createStatsigRuntime } = await import("@/lib/statsig-runtime");
        if (!isAllowed()) return;
        runtime ??= createStatsigRuntime(sdkKey, isAllowed);
        await runtime.start();
        if (isAllowed()) runtime.pageView(window.location.pathname);
        else runtime.pause();
      })().catch(() => { runtime?.pause(); });
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ADMIN_SESSION_STORAGE_KEY || event.key === COOKIE_CONSENT_EVENT) reconcile();
    };
    const onProductClick = (event: MouseEvent) => {
      if (!event.isTrusted || !isAllowed() || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-amazon-product-link]");
      if (!link) return;
      const productId = link.dataset.productId;
      const productTitle = link.dataset.productTitle;
      if (!productId || !productTitle) return;
      const path = window.location.pathname;
      // Keep the original Amazon navigation instant, even if tracking fails.
      void fetch("/api/analytics/amazon-click/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, path, analyticsConsent: true }),
        keepalive: true,
      }).catch(() => {});
      runtime?.productClick(productId, productTitle, path);
    };

    reconcileRef.current = reconcile;
    window.addEventListener(COOKIE_CONSENT_EVENT, reconcile);
    window.addEventListener(ADMIN_SESSION_EVENT, reconcile);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", reconcile);
    document.addEventListener("click", onProductClick, true);
    reconcile();
    return () => {
      disposed = true;
      reconcileRef.current = null;
      window.removeEventListener(COOKIE_CONSENT_EVENT, reconcile);
      window.removeEventListener(ADMIN_SESSION_EVENT, reconcile);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", reconcile);
      document.removeEventListener("click", onProductClick, true);
      runtime?.dispose();
    };
  }, []);

  useEffect(() => { reconcileRef.current?.(); }, [pathname]);
  return null;
}

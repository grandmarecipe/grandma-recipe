"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_READY_EVENT } from "@/components/AdSenseLoader";
import { ADSENSE_CLIENT, type AdSenseSlotId } from "@/lib/adsense";
import { ADMIN_SESSION_EVENT } from "@/lib/admin-session";
import { MEMBER_SESSION_EVENT } from "@/lib/member-session";
import {
  applyAdsSuppressionClass,
  shouldSuppressAds,
} from "@/lib/ads-suppression";

declare global {
  interface Window {
    adsbygoogle: Record<string, unknown>[];
  }
}

type AdFormat = "auto" | "fluid" | "autorelaxed";

interface AdUnitProps {
  slot: AdSenseSlotId;
  format?: AdFormat;
  /** Required for In-article units from AdSense. */
  layout?: "in-article";
  className?: string;
}

function pushAd() {
  try {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.push({});
  } catch {
    // Ad blocker or script race — ignore.
  }
}

/**
 * Manual AdSense unit for public visitors.
 * Hidden for signed-in admins and members.
 */
export function AdUnit({
  slot,
  format = "auto",
  layout,
  className = "",
}: AdUnitProps) {
  const pathname = usePathname();
  const [suppressed, setSuppressed] = useState(true);

  useEffect(() => {
    function refresh() {
      setSuppressed(applyAdsSuppressionClass());
    }
    refresh();
    window.addEventListener(ADMIN_SESSION_EVENT, refresh);
    window.addEventListener(MEMBER_SESSION_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ADMIN_SESSION_EVENT, refresh);
      window.removeEventListener(MEMBER_SESSION_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [pathname]);

  useEffect(() => {
    if (suppressed || shouldSuppressAds()) return;

    function tryPush() {
      if (document.getElementById("adsense-script")) {
        pushAd();
      }
    }

    tryPush();
    window.addEventListener(ADSENSE_READY_EVENT, tryPush);
    return () => window.removeEventListener(ADSENSE_READY_EVENT, tryPush);
  }, [pathname, slot, suppressed]);

  if (suppressed) return null;

  return (
    <div
      className={`ad-unit no-print ${className}`.trim()}
      data-ad-slot={slot}
      data-ad-layout={layout || undefined}
      aria-hidden="true"
    >
      <ins
        className="adsbygoogle"
        style={{
          display: "block",
          textAlign: layout === "in-article" ? "center" : undefined,
        }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        {...(layout ? { "data-ad-layout": layout } : {})}
        {...(format === "auto"
          ? { "data-full-width-responsive": "true" }
          : {})}
      />
    </div>
  );
}

import { hasAdminSession } from "@/lib/admin-session";
import { hasMemberSession } from "@/lib/member-session";

/**
 * Hide AdSense for signed-in admins and members (no ad impressions while logged in).
 */
export function shouldSuppressAds(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const path = window.location.pathname || "";
    if (path.startsWith("/admin")) return true;
  } catch {
    return true;
  }
  return hasAdminSession() || hasMemberSession();
}

export function applyAdsSuppressionClass(suppress = shouldSuppressAds()) {
  if (typeof document === "undefined") return suppress;
  document.documentElement.classList.toggle("ads-suppressed", suppress);
  return suppress;
}

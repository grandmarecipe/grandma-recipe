import { hasAdminSession } from "@/lib/admin-session";
import { hasMemberSession } from "@/lib/member-session";

/**
 * Hide AdSense for signed-in admins and members, admin routes,
 * and public auth pages (sign in / sign up).
 */
export function shouldSuppressAds(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const path = window.location.pathname || "";
    if (path.startsWith("/admin")) return true;
    if (path.startsWith("/account/login")) return true;
    if (path.startsWith("/account/signup")) return true;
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

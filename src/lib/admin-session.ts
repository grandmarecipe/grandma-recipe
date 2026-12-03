export const ADMIN_SESSION_STORAGE_KEY = "grandma-admin-session";
export const ADMIN_SESSION_EVENT = "grandma-admin-session-changed";

/** Treat even expired/malformed stored admin sessions as private for analytics. */
export function hasAdminSession(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY) !== null;
  } catch {
    return true;
  }
}

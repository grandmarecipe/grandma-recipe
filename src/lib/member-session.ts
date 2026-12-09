export const MEMBER_SESSION_STORAGE_KEY = "grandma-member-session";
export const MEMBER_SESSION_EVENT = "grandma-member-session-change";

/** Treat even expired/malformed stored member sessions as signed-in for ad gating. */
export function hasMemberSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MEMBER_SESSION_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

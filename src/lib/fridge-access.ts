/**
 * Temporary free period: Fridge meals kitchen is open to everyone.
 * Flip to false when paid subscriptions go live.
 */
export const FRIDGE_MEALS_FREE_FOR_ALL = true;

export function memberHasFridgeAccess(
  subscriptionStatus?: string | null,
): boolean {
  if (FRIDGE_MEALS_FREE_FOR_ALL) return true;
  return subscriptionStatus === "active";
}

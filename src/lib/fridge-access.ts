/**
 * Free period flag for signed-in members only. Authentication is always
 * required; when false, members also need an active subscription.
 */
export const FRIDGE_MEALS_FREE_FOR_ALL = true;

export function memberHasFridgeAccess(
  subscriptionStatus?: string | null,
): boolean {
  if (FRIDGE_MEALS_FREE_FOR_ALL) return true;
  return subscriptionStatus === "active";
}

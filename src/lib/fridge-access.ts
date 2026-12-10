/**
 * Free period flag. When false, Fridge meals / Kitchen / Save require
 * an active membership (admin Activate until Stripe).
 */
export const FRIDGE_MEALS_FREE_FOR_ALL = false;

export function memberHasFridgeAccess(
  subscriptionStatus?: string | null,
): boolean {
  if (FRIDGE_MEALS_FREE_FOR_ALL) return true;
  return subscriptionStatus === "active";
}

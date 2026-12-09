/** DEV-only fridge photo → meal suggestions helpers. */

export function isFridgeMealsEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) return false;
  if (process.env.ENABLE_FRIDGE_MEALS === "0") return false;
  if (process.env.ENABLE_FRIDGE_MEALS === "1") return true;
  return process.env.NODE_ENV !== "production";
}

const BLOCKED =
  /\b(pork|bacon|\bham\b|prosciutto|pancetta|carnitas|pulled pork|pork loin|pork belly|ground pork|andouille|martini|cocktail|mocktail|vodka|whiskey|whisky|bourbon|tequila|\brum\b|\bgin\b|\bbeer\b|\bwine\b|prosecco|champagne|sangria|aperol|negroni|cognac|brandy|liqueur|marsala|sherry|vermouth|sake|soju)\b/i;

export function isBlockedFoodTerm(value: string): boolean {
  return BLOCKED.test(value.trim().toLowerCase());
}

export function filterBlockedTerms(values: string[]): string[] {
  return values
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => !isBlockedFoodTerm(item));
}

export type FridgeCatalogRecipe = {
  id?: string;
  slug: string;
  title: string;
  focusKeyword?: string;
  category?: string;
  excerpt?: string;
  ingredientsPreview?: string[];
};

export type FridgeSiteMatch = {
  title: string;
  slug: string;
  id?: string;
  reason: string;
  matchedIngredients: string[];
};

export type FridgeInventedIdea = {
  title: string;
  whyItFits: string;
  missingOptionalIngredients: string[];
};

export type FridgeMealsResult = {
  ingredients: string[];
  confidenceNotes?: string;
  siteMatches: FridgeSiteMatch[];
  inventedIdeas: FridgeInventedIdea[];
};

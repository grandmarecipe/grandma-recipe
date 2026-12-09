import type { FunctionReturnType } from "convex/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../convex/_generated/api";
import { getAllRecipeMeta } from "@/lib/content";
import {
  filterBlockedTerms,
  isBlockedFoodTerm,
  type FridgeCatalogRecipe,
  type FridgeInventedIdea,
  type FridgeMealsResult,
  type FridgeSiteMatch,
} from "@/lib/fridge-meals";

export const FRIDGE_MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const CATALOG_LIMIT = 120;

type VisionJson = {
  ingredients?: unknown;
  confidenceNotes?: unknown;
  siteMatches?: unknown;
  inventedIdeas?: unknown;
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);
}

async function enrichWithIngredients(
  convex: ReturnType<typeof getConvexClient>,
  bySlug: Map<string, FridgeCatalogRecipe>,
  mode: "admin" | "public",
  adminToken?: string,
) {
  const enrichTargets = [...bySlug.values()].slice(0, 40);
  await Promise.all(
    enrichTargets.map(async (row) => {
      try {
        if (mode === "admin" && row.id && adminToken) {
          const full = await convex.query(api.articles.get, {
            token: adminToken,
            id: row.id as never,
          });
          if (!full) return;
          const ingredients = (full.ingredients || [])
            .map((item: string) => item.trim())
            .filter(Boolean)
            .slice(0, 12);
          bySlug.set(row.slug, { ...row, ingredientsPreview: ingredients });
          return;
        }

        const full = await convex.query(api.articles.getPublishedBySlug, {
          slug: row.slug,
        });
        if (!full) return;
        const ingredients = (full.ingredients || [])
          .map((item: string) => item.trim())
          .filter(Boolean)
          .slice(0, 12);
        bySlug.set(row.slug, {
          ...row,
          id: full._id,
          ingredientsPreview: ingredients,
        });
      } catch {
        // Meta-only match still works.
      }
    }),
  );
}

export async function loadFridgeCatalogForAdmin(
  convex: ReturnType<typeof getConvexClient>,
  token: string,
): Promise<FridgeCatalogRecipe[]> {
  const bySlug = new Map<string, FridgeCatalogRecipe>();

  for (const recipe of getAllRecipeMeta()) {
    bySlug.set(recipe.slug, {
      slug: recipe.slug,
      title: recipe.title,
      category: recipe.category,
      excerpt: recipe.excerpt?.slice(0, 160),
    });
  }

  let cursor: string | null = null;
  for (let page = 0; page < 20; page += 1) {
    const result: FunctionReturnType<typeof api.articles.list> =
      await convex.query(api.articles.list, {
        token,
        paginationOpts: { numItems: 100, cursor },
      });
    for (const row of result.page) {
      bySlug.set(row.slug, {
        id: row._id,
        slug: row.slug,
        title: row.title,
        focusKeyword: row.focusKeyword,
        category: row.category,
        excerpt: row.excerpt?.slice(0, 160),
      });
    }
    if (result.isDone) break;
    cursor = result.continueCursor;
  }

  await enrichWithIngredients(convex, bySlug, "admin", token);
  return [...bySlug.values()].slice(0, CATALOG_LIMIT);
}

export async function loadFridgeCatalogForMember(
  convex: ReturnType<typeof getConvexClient>,
): Promise<FridgeCatalogRecipe[]> {
  const bySlug = new Map<string, FridgeCatalogRecipe>();

  for (const recipe of getAllRecipeMeta()) {
    bySlug.set(recipe.slug, {
      slug: recipe.slug,
      title: recipe.title,
      category: recipe.category,
      excerpt: recipe.excerpt?.slice(0, 160),
    });
  }

  let cursor: string | null = null;
  for (let page = 0; page < 20; page += 1) {
    const result: FunctionReturnType<typeof api.articles.listPublishedPage> =
      await convex.query(api.articles.listPublishedPage, {
        paginationOpts: { numItems: 100, cursor },
      });
    for (const row of result.page) {
      bySlug.set(row.slug, {
        slug: row.slug,
        title: row.title,
        category: row.category,
        excerpt: row.excerpt?.slice(0, 160),
      });
    }
    if (result.isDone) break;
    cursor = result.continueCursor;
  }

  await enrichWithIngredients(convex, bySlug, "public");
  return [...bySlug.values()].slice(0, CATALOG_LIMIT);
}

async function openaiVisionJson(
  imageBase64: string,
  mimeType: string,
  catalog: FridgeCatalogRecipe[],
): Promise<VisionJson> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local for this feature.",
    );
  }

  const model =
    process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o";
  const catalogText = catalog
    .map((row, index) => {
      const bits = [
        `${index + 1}. ${row.title}`,
        `slug=${row.slug}`,
        row.id ? `id=${row.id}` : null,
        row.focusKeyword ? `keyword=${row.focusKeyword}` : null,
        row.category ? `category=${row.category}` : null,
        row.ingredientsPreview?.length
          ? `ingredients=${row.ingredientsPreview.join("; ")}`
          : null,
      ].filter(Boolean);
      return bits.join(" | ");
    })
    .join("\n");

  const system = `You help Grandma Recipe suggest meals from a fridge or ingredient photo.
Rules:
- Identify only edible ingredients clearly visible or strongly implied.
- Never suggest pork or pork products (bacon, ham, sausage from pork, prosciutto, etc.).
- Never suggest alcohol or cooking with wine/beer/spirits.
- Prefer chicken, beef, turkey, fish, seafood, eggs, dairy, vegetables, grains, legumes.
- Return JSON only.

JSON shape:
{
  "ingredients": string[],
  "confidenceNotes": string,
  "siteMatches": [{ "title": string, "slug": string, "id": string|undefined, "reason": string, "matchedIngredients": string[] }],
  "inventedIdeas": [{ "title": string, "whyItFits": string, "missingOptionalIngredients": string[] }]
}

siteMatches: pick 3-6 recipes from the provided catalog that best fit the detected ingredients. Use exact slug (and id when provided).
inventedIdeas: propose 3-5 additional meal ideas that are NOT required to be in the catalog. Keep them simple, homestyle, and doable with the photo ingredients plus common pantry staples.`;

  const userText = `Analyze this fridge/ingredient photo.
Existing Grandma Recipe catalog (choose siteMatches only from here):
${catalogText || "(empty catalog)"}`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            { type: "text", text: userText },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI error (${response.status}): ${detail.slice(0, 400)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty response.");
  return JSON.parse(content) as VisionJson;
}

function normalizeResult(
  raw: VisionJson,
  catalog: FridgeCatalogRecipe[],
): FridgeMealsResult {
  const bySlug = new Map(catalog.map((row) => [row.slug, row]));

  const ingredients = filterBlockedTerms(asStringArray(raw.ingredients));

  const siteMatches: FridgeSiteMatch[] = [];
  if (Array.isArray(raw.siteMatches)) {
    for (const item of raw.siteMatches) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const slug = String(row.slug || "").trim();
      const catalogRow = bySlug.get(slug);
      const title =
        String(row.title || catalogRow?.title || "").trim() || slug;
      if (!slug || !title) continue;
      if (isBlockedFoodTerm(title)) continue;
      const matchedIngredients = filterBlockedTerms(
        asStringArray(row.matchedIngredients),
      );
      siteMatches.push({
        title,
        slug,
        id: catalogRow?.id || (typeof row.id === "string" ? row.id : undefined),
        reason: String(row.reason || "Uses ingredients from your photo.").trim(),
        matchedIngredients,
      });
    }
  }

  const inventedIdeas: FridgeInventedIdea[] = [];
  if (Array.isArray(raw.inventedIdeas)) {
    for (const item of raw.inventedIdeas) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const title = String(row.title || "").trim();
      if (!title || isBlockedFoodTerm(title)) continue;
      const whyItFits = String(row.whyItFits || "").trim();
      if (whyItFits && isBlockedFoodTerm(whyItFits)) continue;
      inventedIdeas.push({
        title,
        whyItFits: whyItFits || "Fits the ingredients in your photo.",
        missingOptionalIngredients: filterBlockedTerms(
          asStringArray(row.missingOptionalIngredients),
        ),
      });
    }
  }

  return {
    ingredients,
    confidenceNotes:
      typeof raw.confidenceNotes === "string"
        ? raw.confidenceNotes.trim()
        : undefined,
    siteMatches: siteMatches.slice(0, 6),
    inventedIdeas: inventedIdeas.slice(0, 5),
  };
}

export function parseFridgeImageBody(body: {
  imageBase64?: string;
  mimeType?: string;
}): { imageBase64: string; mimeType: string } | { error: string; status: number } {
  const mimeType = (body.mimeType || "image/jpeg").trim().toLowerCase();
  if (!/^image\/(jpeg|jpg|png|webp|gif)$/.test(mimeType)) {
    return {
      error: "Unsupported image type. Use JPEG, PNG, or WebP.",
      status: 400,
    };
  }

  const imageBase64 = (body.imageBase64 || "")
    .replace(/^data:image\/[a-zA-Z+]+;base64,/, "")
    .trim();
  if (!imageBase64) {
    return { error: "Image is required.", status: 400 };
  }

  const approxBytes = Math.floor((imageBase64.length * 3) / 4);
  if (approxBytes > FRIDGE_MAX_IMAGE_BYTES) {
    return {
      error: "Image is too large. Keep under about 4MB.",
      status: 400,
    };
  }

  return { imageBase64, mimeType };
}

export async function analyzeFridgePhoto(options: {
  imageBase64: string;
  mimeType: string;
  catalog: FridgeCatalogRecipe[];
}): Promise<FridgeMealsResult & { catalogSize: number }> {
  const raw = await openaiVisionJson(
    options.imageBase64,
    options.mimeType,
    options.catalog,
  );
  const result = normalizeResult(raw, options.catalog);
  return {
    ...result,
    catalogSize: options.catalog.length,
  };
}

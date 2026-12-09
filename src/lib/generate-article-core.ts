import {
  buildArticleBodyPrompt,
  buildRecipeDataPrompt,
  slugifyTitle,
  stripEmDashes,
} from "@/lib/article-generate-prompts";
import {
  buildRecipeEquipmentBlock,
  parseEquipmentItems,
  prependRecipeMetaBlocks,
} from "@/lib/equipment";
import { stripLeadingIntroParagraph } from "@/lib/html";
import {
  buildRecipeNutritionBlock,
  caloriesFromNutrition,
  parseNutritionRows,
} from "@/lib/nutrition";
import type {
  GenerateArticleInput,
  GenerateCategory,
  GeneratedArticle,
} from "@/lib/article-generate-types";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

const CATEGORIES = new Set([
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
  "dessert",
]);

export function isGenerateCategory(value: string): value is GenerateCategory {
  return CATEGORIES.has(value);
}

async function openaiJson<T>(messages: ChatMessage[]): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local (and Vercel env).",
    );
  }

  const model = process.env.OPENAI_MODEL || "gpt-5.6-luna";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages,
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
  return JSON.parse(content) as T;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\n|•|;/)
      .map((item) => item.replace(/^[-*\d.)\s]+/, "").trim())
      .filter(Boolean);
  }
  return [];
}

function cleanOptional(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = stripEmDashes(value).trim();
  return trimmed ? trimmed : undefined;
}

function cleanStringList(value: unknown): string[] {
  return asStringArray(value).map((item) => stripEmDashes(item));
}

export function validateGenerateInput(input: GenerateArticleInput): string | null {
  if (input.category && !isGenerateCategory(input.category)) {
    return "Invalid category";
  }
  if (input.mode === "paste") {
    if (!input.pastedDraft?.trim()) {
      return "Paste a draft to generate from.";
    }
    return null;
  }
  if (!input.primaryKeyword?.trim()) {
    return "Primary keyword is required.";
  }
  if (input.mode === "keyword_recipe") {
    const paste =
      input.recipePaste?.trim() ||
      input.ingredientsText?.trim() ||
      input.instructionsText?.trim() ||
      "";
    if (!paste) {
      return "Paste a recipe (ingredients at minimum). Instructions can be missing — AI will write them.";
    }
  }
  return null;
}

/** Shared OpenAI recipe + article generation used by admin and fridge flows. */
export async function generateArticleFromInput(
  raw: GenerateArticleInput,
): Promise<GeneratedArticle> {
  const input: GenerateArticleInput = {
    mode: raw.mode,
    primaryKeyword: raw.primaryKeyword?.trim() || "",
    category: raw.category,
    notes: raw.notes,
    recipePaste: raw.recipePaste,
    ingredientsText: raw.ingredientsText,
    instructionsText: raw.instructionsText,
    pastedDraft: raw.pastedDraft,
  };

  const validationError = validateGenerateInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const recipeData = await openaiJson<{
    focusKeyword?: string;
    category?: string;
    title?: string;
    excerpt?: string;
    ingredients?: unknown;
    instructions?: unknown;
    prepTime?: string;
    cookTime?: string;
    totalTime?: string;
    servings?: string;
    calories?: string;
    cuisine?: string;
    course?: string;
    nutrition?: unknown;
    equipment?: unknown;
  }>([
    {
      role: "system",
      content:
        "You are a recipe CMS assistant for Grandma Recipe. Always return valid JSON only. Never include pork or alcohol.",
    },
    { role: "user", content: buildRecipeDataPrompt(input) },
  ]);

  const focusKeyword =
    cleanOptional(recipeData.focusKeyword) ||
    input.primaryKeyword ||
    "homemade recipe";
  const title =
    cleanOptional(recipeData.title) ||
    focusKeyword.replace(/\b\w/g, (c) => c.toUpperCase());
  const ingredients = cleanStringList(recipeData.ingredients);
  const instructions = cleanStringList(recipeData.instructions);

  const detectedCategory = cleanOptional(recipeData.category)?.toLowerCase();
  const category: GenerateCategory =
    (input.category && isGenerateCategory(input.category)
      ? input.category
      : undefined) ||
    (detectedCategory && isGenerateCategory(detectedCategory)
      ? detectedCategory
      : "dinner");

  if (ingredients.length === 0 || instructions.length === 0) {
    throw new Error(
      "Generation did not produce ingredients and instructions. Try again.",
    );
  }

  const excerpt =
    cleanOptional(recipeData.excerpt) ||
    `A cozy homemade ${focusKeyword} recipe from Grandma's kitchen.`;

  const articleBody = await openaiJson<{
    seoTitle?: string;
    seoDescription?: string;
    contentHtml?: string;
  }>([
    {
      role: "system",
      content:
        "You are a recipe blog writer for Grandma Recipe. Always return valid JSON only. contentHtml must be HTML, not markdown. Never include pork or alcohol.",
    },
    {
      role: "user",
      content: buildArticleBodyPrompt({
        focusKeyword,
        title,
        category,
        excerpt,
        ingredients,
        instructions,
        prepTime: cleanOptional(recipeData.prepTime),
        cookTime: cleanOptional(recipeData.cookTime),
        totalTime: cleanOptional(recipeData.totalTime),
        servings: cleanOptional(recipeData.servings),
        cuisine: cleanOptional(recipeData.cuisine),
        course: cleanOptional(recipeData.course),
      }),
    },
  ]);

  const contentHtmlRaw = cleanOptional(articleBody.contentHtml);
  if (!contentHtmlRaw) {
    throw new Error("Generation did not produce article HTML. Try again.");
  }

  const nutrition = parseNutritionRows(recipeData.nutrition);
  const equipment = parseEquipmentItems(recipeData.equipment);
  const contentHtml = stripEmDashes(
    prependRecipeMetaBlocks(stripLeadingIntroParagraph(contentHtmlRaw), [
      buildRecipeNutritionBlock(nutrition),
      buildRecipeEquipmentBlock(equipment),
    ]),
  );
  const calories =
    cleanOptional(recipeData.calories) || caloriesFromNutrition(nutrition);

  return {
    title,
    slug: slugifyTitle(focusKeyword),
    excerpt,
    category,
    contentHtml,
    ingredients,
    instructions,
    seoTitle: cleanOptional(articleBody.seoTitle) || title.slice(0, 60),
    seoDescription:
      cleanOptional(articleBody.seoDescription) || excerpt.slice(0, 160),
    prepTime: cleanOptional(recipeData.prepTime),
    cookTime: cleanOptional(recipeData.cookTime),
    totalTime: cleanOptional(recipeData.totalTime),
    servings: cleanOptional(recipeData.servings),
    calories,
    cuisine: cleanOptional(recipeData.cuisine),
    course: cleanOptional(recipeData.course),
    focusKeyword,
  };
}

export { slugifyTitle };

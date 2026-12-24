import { NextRequest, NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../../convex/_generated/api";
import { isBlockedFoodTerm } from "@/lib/fridge-meals";
import { generateArticleFromInput } from "@/lib/generate-article-core";
import { getRecipeBySlug } from "@/lib/content";
import { slugifyTitle } from "@/lib/article-generate-prompts";
import { reserveMemberAi } from "@/lib/member-ai-limit";

export const runtime = "nodejs";
export const maxDuration = 120;

type Body = {
  token?: string;
  title?: string;
  whyItFits?: string;
  missingOptionalIngredients?: string[];
  fridgeIngredients?: string[];
};

function validIngredients(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.length <= 50
    && value.every(item => typeof item === "string" && item.length <= 200));
}

function buildNotes(body: Body): string {
  const extras = (body.missingOptionalIngredients || [])
    .map((item) => String(item).trim())
    .filter(Boolean);
  const fridge = (body.fridgeIngredients || [])
    .map((item) => String(item).trim())
    .filter(Boolean);

  return [
    "Fridge meals invented idea for a member.",
    "Write a complete Grandma Recipe style homemade recipe.",
    "Never use pork or alcohol.",
    body.whyItFits?.trim()
      ? `Why this idea fits the fridge photo: ${body.whyItFits.trim()}`
      : null,
    fridge.length ? `Detected fridge ingredients: ${fridge.join(", ")}` : null,
    extras.length ? `Optional extras the member may need: ${extras.join(", ")}` : null,
    "Prefer simple pantry-friendly steps. Keep the tone warm and practical.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function POST(request: NextRequest) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json(
      { error: "Sign in to generate a recipe." },
      { status: 401 },
    );
  }

  if ((body.title !== undefined && typeof body.title !== "string")
    || (body.whyItFits !== undefined && typeof body.whyItFits !== "string")
    || !validIngredients(body.missingOptionalIngredients)
    || !validIngredients(body.fridgeIngredients)
    || (body.title?.length ?? 0) > 200
    || (body.whyItFits?.length ?? 0) > 2000) {
    return NextResponse.json({ error: "Invalid recipe idea." }, { status: 400 });
  }
  const title = String(body.title || "").trim();
  if (!title) {
    return NextResponse.json(
      { error: "Idea title is required." },
      { status: 400 },
    );
  }
  if (isBlockedFoodTerm(title) || isBlockedFoodTerm(body.whyItFits || "")) {
    return NextResponse.json(
      { error: "That idea cannot be generated under our content rules." },
      { status: 400 },
    );
  }

  const convex = getConvexClient();
  let member;
  try {
    member = await convex.query(api.memberAuth.me, { token });
  } catch {
    return NextResponse.json({ error: "Unable to verify your session. Please try again." }, { status: 503 });
  }
  if (!member) {
    return NextResponse.json(
      { error: "Sign in to generate a recipe." },
      { status: 401 },
    );
  }
  if (!member.subscribed) {
    return NextResponse.json(
      {
        error: "An active subscription is required to generate fridge recipes.",
        code: "subscription_required",
      },
      { status: 403 },
    );
  }
  const slugGuess = slugifyTitle(title);
  if (slugGuess) {
    const fileRecipe = getRecipeBySlug(slugGuess);
    if (fileRecipe) {
      return NextResponse.json({
        reused: true,
        published: true,
        recipe: {
          id: null,
          slug: fileRecipe.slug,
          title: fileRecipe.title,
          excerpt: fileRecipe.excerpt,
          category: fileRecipe.category,
          ingredients: fileRecipe.ingredients || [],
          instructions: fileRecipe.instructions || [],
          prepTime: fileRecipe.prepTime,
          cookTime: fileRecipe.cookTime,
          totalTime: fileRecipe.totalTime,
          servings: fileRecipe.servings,
          status: "published" as const,
        },
      });
    }

    const existingCms = await convex.query(api.articles.lookupBySlugForMember, {
      token,
      slug: slugGuess,
    });
    if (existingCms) {
      return NextResponse.json({
        reused: true,
        published: existingCms.status === "published",
        recipe: {
          id: existingCms.id,
          slug: existingCms.slug,
          title: existingCms.title,
          excerpt: existingCms.excerpt,
          category: existingCms.category,
          ingredients: existingCms.ingredients,
          instructions: existingCms.instructions,
          prepTime: existingCms.prepTime,
          cookTime: existingCms.cookTime,
          totalTime: existingCms.totalTime,
          servings: existingCms.servings,
          status: existingCms.status,
        },
      });
    }
  }

  if ((member.fridgeIdeaRemaining ?? 0) <= 0) {
    return NextResponse.json(
      {
        error:
          "You can generate up to 5 fridge recipes per day. Try again tomorrow.",
        code: "rate_limited",
      },
      { status: 429 },
    );
  }

  try {
    const limited = await reserveMemberAi(convex, token, "recipe");
    if (limited) return limited;
    const article = await generateArticleFromInput({
      mode: "keyword",
      primaryKeyword: title,
      notes: buildNotes(body),
    });

    if (
      isBlockedFoodTerm(article.title) ||
      article.ingredients.some((item) => isBlockedFoodTerm(item)) ||
      article.instructions.some((item) => isBlockedFoodTerm(item))
    ) {
      return NextResponse.json(
        {
          error:
            "Generated recipe did not pass our pork/alcohol content check. Try another idea.",
        },
        { status: 422 },
      );
    }

    const saved = await convex.mutation(api.articles.createFromMemberFridgeIdea, {
      token,
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      category: article.category,
      contentHtml: article.contentHtml,
      ingredients: article.ingredients,
      instructions: article.instructions,
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
      focusKeyword: article.focusKeyword,
      prepTime: article.prepTime,
      cookTime: article.cookTime,
      totalTime: article.totalTime,
      servings: article.servings,
      calories: article.calories,
      cuisine: article.cuisine,
      course: article.course,
    });

    return NextResponse.json({
      reused: saved.reused,
      published: saved.status === "published",
      recipe: {
        id: saved.id,
        slug: saved.slug,
        title: saved.title,
        excerpt: saved.excerpt,
        category: saved.category,
        ingredients: saved.ingredients,
        instructions: saved.instructions,
        prepTime: saved.prepTime,
        cookTime: saved.cookTime,
        totalTime: saved.totalTime,
        servings: saved.servings,
        status: saved.status,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not generate that recipe.";
    const status = message.includes("per day")
      ? 429
      : message.includes("Unauthorized") || message.includes("subscription")
        ? 403
        : 500;
    return NextResponse.json({
      error: status === 429
        ? "You can generate up to 5 fridge recipes per day. Please try again later."
        : status === 403 ? "Please sign in with an active membership."
          : "Unable to generate this recipe. Please try again later.",
    }, { status });
  }
}

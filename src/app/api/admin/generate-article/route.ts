import { NextRequest, NextResponse } from "next/server";
import { getConvexClient } from "@/lib/convex";
import { api } from "../../../../../convex/_generated/api";
import { getRecipeBySlug } from "@/lib/content";
import { findExistingForGenerate } from "@/lib/find-existing-for-generate";
import {
  generateArticleFromInput,
  isGenerateCategory,
  slugifyTitle,
  validateGenerateInput,
} from "@/lib/generate-article-core";
import type {
  GenerateArticleInput,
  GenerateCategory,
} from "@/lib/article-generate-types";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as GenerateArticleInput & {
      token?: string;
    };

    if (!body.token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const convex = getConvexClient();
    const admin = await convex.query(api.adminAuth.me, { token: body.token });
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (body.category && !isGenerateCategory(body.category)) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }

    const input: GenerateArticleInput = {
      mode: body.mode,
      primaryKeyword: body.primaryKeyword?.trim() || "",
      category: body.category as GenerateCategory | undefined,
      notes: body.notes,
      recipePaste: body.recipePaste,
      ingredientsText: body.ingredientsText,
      instructionsText: body.instructionsText,
      pastedDraft: body.pastedDraft,
    };

    const validationError = validateGenerateInput(input);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    if (body.mode !== "paste" && body.primaryKeyword?.trim()) {
      const existing = await findExistingForGenerate(
        convex,
        body.token,
        body.primaryKeyword,
      );
      if (existing) {
        const label =
          existing.matchType === "slug" ? "URL slug" : "Primary keyword";
        return NextResponse.json(
          {
            error: `${label} already used by “${existing.title}” (/${existing.slug}/). Open it in Admin → Articles instead of generating a duplicate.`,
            existing: {
              id: existing._id,
              slug: existing.slug,
              title: existing.title,
              status: existing.status,
              matchType: existing.matchType,
            },
          },
          { status: 409 },
        );
      }

      const fileSlug = slugifyTitle(body.primaryKeyword);
      const fileRecipe = fileSlug ? getRecipeBySlug(fileSlug) : null;
      if (fileRecipe) {
        return NextResponse.json(
          {
            error: `A live recipe already exists at /${fileRecipe.slug}/ (“${fileRecipe.title}”). Import or edit it in the CMS instead of generating a duplicate.`,
            existing: {
              slug: fileRecipe.slug,
              title: fileRecipe.title,
              source: "file",
            },
          },
          { status: 409 },
        );
      }
    }

    const article = await generateArticleFromInput(input);
    return NextResponse.json({ article });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Generation failed.";
    const status =
      message.includes("did not produce") || message.includes("OpenAI error")
        ? 502
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { commentReply } from "./commentReply";

/** Matches site CategorySlug values. */
const categorySlug = v.union(
  v.literal("breakfast"),
  v.literal("lunch"),
  v.literal("dinner"),
  v.literal("snacks"),
  v.literal("dessert"),
);

const featureImagePromptResult = v.object({
  prompt: v.string(),
  alt_text_1: v.string(),
  title_1: v.string(),
  caption_1: v.string(),
  description_1: v.string(),
  alt_text_2: v.string(),
  title_2: v.string(),
  caption_2: v.string(),
  description_2: v.string(),
});

const sectionImagePromptResult = v.object({
  prompt: v.string(),
  alt_text: v.string(),
  title: v.string(),
  caption: v.string(),
  description: v.string(),
});

const imagePromptBundle = v.object({
  focusKeyword: v.string(),
  feature: v.optional(featureImagePromptResult),
  ingredients: v.optional(sectionImagePromptResult),
  how_to_make: v.optional(sectionImagePromptResult),
  how_to_serve: v.optional(sectionImagePromptResult),
});

const imageAssetRecord = v.object({
  publicPath: v.string(),
  r2Key: v.string(),
  alt: v.string(),
  title: v.string(),
  caption: v.string(),
  description: v.string(),
  uploadedAt: v.string(),
  width: v.optional(v.number()),
  height: v.optional(v.number()),
});

const imageAssetsBundle = v.object({
  feature: v.optional(imageAssetRecord),
  ingredients: v.optional(imageAssetRecord),
  how_to_make: v.optional(imageAssetRecord),
  how_to_serve: v.optional(imageAssetRecord),
});

export default defineSchema({
  /** Anonymous click history for date/time reporting; no visitor identifiers. */
  amazonClickEvents: defineTable({
    productId: v.string(),
    productTitle: v.string(),
    path: v.string(),
    day: v.string(),
    clickedAt: v.number(),
  })
    .index("by_clickedAt", ["clickedAt"])
    .index("by_day_and_clickedAt", ["day", "clickedAt"]),

  /** Aggregate outbound clicks only; no visitor identity or browsing history. */
  amazonClickStats: defineTable({
    scope: v.union(v.literal("all"), v.literal("day"), v.literal("product"), v.literal("page")),
    key: v.string(),
    clicks: v.number(),
    firstClickAt: v.number(),
    lastClickAt: v.number(),
    productId: v.optional(v.string()),
    productTitle: v.optional(v.string()),
    path: v.optional(v.string()),
    productCount: v.optional(v.number()),
  })
    .index("by_scope_and_key", ["scope", "key"])
    .index("by_scope_and_clicks", ["scope", "clicks"])
    .index("by_scope_and_productId_and_clicks", ["scope", "productId", "clicks"]),

  recipeRatings: defineTable({
    slug: v.string(),
    sum: v.number(),
    count: v.number(),
  }).index("by_slug", ["slug"]),

  recipeComments: defineTable({
    slug: v.string(),
    name: v.string(),
    body: v.string(),
    createdAt: v.string(),
    moderationStatus: v.optional(v.union(v.literal("approved"), v.literal("pending"), v.literal("hidden"))),
    reply: v.optional(commentReply),
  })
    .index("by_slug", ["slug"])
    .index("by_slug_and_status", ["slug", "moderationStatus"])
    .index("by_status", ["moderationStatus"]),

  commentSettings: defineTable({
    key: v.literal("comments"),
    requireApproval: v.boolean(),
  }).index("by_key", ["key"]),

  /** Email/password admins — signup only if email is in ADMIN_EMAILS. */
  adminUsers: defineTable({
    email: v.string(),
    passwordHash: v.string(),
    createdAt: v.string(),
  }).index("by_email", ["email"]),

  adminSessions: defineTable({
    token: v.string(),
    userId: v.id("adminUsers"),
    email: v.string(),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),

  /**
   * Public member accounts (fridge meals subscribers).
   * Stripe billing can plug into subscriptionStatus later.
   */
  members: defineTable({
    email: v.string(),
    passwordHash: v.string(),
    name: v.optional(v.string()),
    subscriptionStatus: v.union(
      v.literal("none"),
      v.literal("active"),
      v.literal("canceled"),
    ),
    /** Unix ms timestamps of fridge idea generates (trimmed to last day). */
    fridgeIdeaGenerates: v.optional(v.array(v.number())),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_email", ["email"])
    .index("by_subscriptionStatus", ["subscriptionStatus"]),

  memberSessions: defineTable({
    token: v.string(),
    userId: v.id("members"),
    email: v.string(),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),

  /** Recipes a subscribed member saved from the public site. */
  savedRecipes: defineTable({
    memberId: v.id("members"),
    slug: v.string(),
    title: v.string(),
    category: v.optional(categorySlug),
    featuredImage: v.optional(v.string()),
    savedAt: v.number(),
  })
    .index("by_member_slug", ["memberId", "slug"])
    .index("by_member_savedAt", ["memberId", "savedAt"]),

  /**
   * CMS articles. Published ones override/add to filesystem recipes
   * on the public site. Heavy body fields live in articleBodies.
   */
  articles: defineTable({
    slug: v.string(),
    title: v.string(),
    excerpt: v.string(),
    category: categorySlug,
    categories: v.array(categorySlug),
    /** @deprecated Prefer articleBodies; kept empty/short after migration. */
    contentHtml: v.string(),
    ingredients: v.array(v.string()),
    instructions: v.array(v.string()),
    featuredImage: v.optional(v.string()),
    featuredImageAlt: v.optional(v.string()),
    featuredImageCaption: v.optional(v.string()),
    featuredImageDescription: v.optional(v.string()),
    featuredImageStorageId: v.optional(v.id("_storage")),
    seoTitle: v.optional(v.string()),
    seoDescription: v.optional(v.string()),
    focusKeyword: v.optional(v.string()),
    prepTime: v.optional(v.string()),
    cookTime: v.optional(v.string()),
    totalTime: v.optional(v.string()),
    servings: v.optional(v.string()),
    calories: v.optional(v.string()),
    cuisine: v.optional(v.string()),
    course: v.optional(v.string()),
    status: v.union(v.literal("draft"), v.literal("published")),
    publishedAt: v.string(),
    /** ISO datetime — cron publishes draft when this time is reached. */
    scheduledPublishAt: v.optional(v.string()),
    modifiedAt: v.string(),
    updatedBy: v.optional(v.string()),
    /** Member Fridge meals idea drafts awaiting admin images/publish. */
    source: v.optional(v.literal("fridge-member")),
    sourceMemberEmail: v.optional(v.string()),
    imagePrompts: v.optional(imagePromptBundle),
    imageAssets: v.optional(imageAssetsBundle),
  })
    .index("by_slug", ["slug"])
    .index("by_status", ["status"])
    .index("by_modified", ["modifiedAt"])
    .index("by_source", ["source"])
    .index("by_sourceMemberEmail", ["sourceMemberEmail"]),

  /** Full recipe body for a CMS article (kept separate so list queries stay small). */
  articleBodies: defineTable({
    articleId: v.id("articles"),
    contentHtml: v.string(),
    ingredients: v.array(v.string()),
    instructions: v.array(v.string()),
  }).index("by_article", ["articleId"]),
});

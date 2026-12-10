import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  getMemberSession,
  requireSubscribedMember,
} from "./memberAuth";

const categorySlug = v.union(
  v.literal("breakfast"),
  v.literal("lunch"),
  v.literal("dinner"),
  v.literal("snacks"),
  v.literal("dessert"),
);

export const listForMember = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const member = await requireSubscribedMember(ctx, token);
    const rows = await ctx.db
      .query("savedRecipes")
      .withIndex("by_member_savedAt", (q) => q.eq("memberId", member.userId))
      .order("desc")
      .take(100);
    return rows.map((row) => ({
      id: row._id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      featuredImage: row.featuredImage,
      savedAt: row.savedAt,
    }));
  },
});

export const isSaved = query({
  args: { token: v.optional(v.string()), slug: v.string() },
  handler: async (ctx, { token, slug }) => {
    const member = await getMemberSession(ctx, token);
    if (!member?.subscribed) return false;
    const existing = await ctx.db
      .query("savedRecipes")
      .withIndex("by_member_slug", (q) =>
        q.eq("memberId", member.userId).eq("slug", slug),
      )
      .unique();
    return Boolean(existing);
  },
});

export const save = mutation({
  args: {
    token: v.string(),
    slug: v.string(),
    title: v.string(),
    category: v.optional(categorySlug),
    featuredImage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const member = await requireSubscribedMember(ctx, args.token);
    const slug = args.slug.trim().toLowerCase();
    if (!slug) throw new Error("Recipe slug is required.");
    const title = args.title.trim();
    if (!title) throw new Error("Recipe title is required.");

    const existing = await ctx.db
      .query("savedRecipes")
      .withIndex("by_member_slug", (q) =>
        q.eq("memberId", member.userId).eq("slug", slug),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        title,
        category: args.category,
        featuredImage: args.featuredImage,
        savedAt: Date.now(),
      });
      return { id: existing._id, saved: true as const };
    }

    const id = await ctx.db.insert("savedRecipes", {
      memberId: member.userId,
      slug,
      title,
      category: args.category,
      featuredImage: args.featuredImage,
      savedAt: Date.now(),
    });
    return { id, saved: true as const };
  },
});

export const unsave = mutation({
  args: {
    token: v.string(),
    slug: v.string(),
  },
  handler: async (ctx, { token, slug }) => {
    const member = await requireSubscribedMember(ctx, token);
    const existing = await ctx.db
      .query("savedRecipes")
      .withIndex("by_member_slug", (q) =>
        q.eq("memberId", member.userId).eq("slug", slug.trim().toLowerCase()),
      )
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return { saved: false as const };
  },
});

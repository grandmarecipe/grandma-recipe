import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { commentReply } from "./commentReply";

const NAME_MIN = 2;
const NAME_MAX = 40;
const BODY_MIN = 5;
const BODY_MAX = 800;

function cleanText(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function looksSpammy(name: string, body: string) {
  const combined = `${name} ${body}`.toLowerCase();
  if (/https?:\/\/|www\.|\.com\/|\.net\/|\.org\//i.test(combined)) {
    return true;
  }
  if (/(viagra|casino|crypto\s*invest|buy\s*followers)/i.test(combined)) {
    return true;
  }
  return false;
}

export const listBySlug = query({
  args: { slug: v.string() },
  returns: v.array(v.object({ id: v.id("recipeComments"), name: v.string(), body: v.string(), createdAt: v.string(), reply: v.optional(commentReply) })),
  handler: async (ctx, { slug }) => {
    // Legacy comments were public before moderation existed. Read those and
    // approved comments through indexes so pending/hidden rows cannot crowd
    // already-public comments out of the 50-comment display window.
    const [legacy, approved] = await Promise.all([
      ctx.db.query("recipeComments").withIndex("by_slug_and_status", q => q.eq("slug", slug).eq("moderationStatus", undefined)).order("desc").take(50),
      ctx.db.query("recipeComments").withIndex("by_slug_and_status", q => q.eq("slug", slug).eq("moderationStatus", "approved")).order("desc").take(50),
    ]);
    const rows = [...legacy, ...approved].sort((a, b) => b._creationTime - a._creationTime).slice(0, 50);

    return rows.map((row) => ({
      id: row._id,
      name: row.name,
      body: row.body,
      createdAt: row.createdAt,
      ...(row.reply ? { reply: row.reply } : {}),
    }));
  },
});

/** Slugs that have at least one comment — used to skip empty reads on the free tier. */
export const listActiveSlugs = query({
  args: {},
  returns: v.array(v.string()),
  handler: async (ctx) => {
    const rows = await ctx.db.query("recipeComments").collect();
    return [...new Set(rows.map((row) => row.slug))];
  },
});

export const add = mutation({
  args: {
    slug: v.string(),
    name: v.string(),
    body: v.string(),
    website: v.optional(v.string()),
  },
  returns: v.object({
    id: v.id("recipeComments"), name: v.string(), body: v.string(), createdAt: v.string(),
    moderationStatus: v.union(v.literal("approved"), v.literal("pending")),
  }),
  handler: async (ctx, args) => {
    // Honeypot — bots fill hidden "website" fields
    if (args.website && args.website.trim()) {
      throw new Error("Comment rejected.");
    }

    const name = cleanText(args.name);
    const body = cleanText(args.body);

    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      throw new Error(`Name must be ${NAME_MIN}–${NAME_MAX} characters.`);
    }
    if (body.length < BODY_MIN || body.length > BODY_MAX) {
      throw new Error(`Comment must be ${BODY_MIN}–${BODY_MAX} characters.`);
    }
    if (looksSpammy(name, body)) {
      throw new Error(
        "Comment looks like spam. Please remove links and try again.",
      );
    }

    const createdAt = new Date().toISOString();
    const settings = await ctx.db.query("commentSettings").withIndex("by_key", q => q.eq("key", "comments")).unique();
    const moderationStatus = settings?.requireApproval ? "pending" as const : "approved" as const;
    const id = await ctx.db.insert("recipeComments", {
      slug: args.slug,
      name,
      body,
      createdAt,
      moderationStatus,
    });

    return {
      id,
      name,
      body,
      createdAt,
      moderationStatus,
    };
  },
});

/** One-time seed from local JSON comments. */
export const seedFromJson = mutation({
  args: {
    secret: v.optional(v.string()),
    entries: v.array(
      v.object({
        slug: v.string(),
        name: v.string(),
        body: v.string(),
        createdAt: v.string(),
      }),
    ),
  },
  returns: v.object({ inserted: v.number() }),
  handler: async (ctx, { entries, secret }) => {
    const expected = process.env.CMS_IMPORT_SECRET?.trim();
    if (!expected || secret !== expected) throw new Error("Unauthorized");
    let inserted = 0;
    for (const entry of entries) {
      await ctx.db.insert("recipeComments", {
        slug: entry.slug,
        name: entry.name,
        body: entry.body,
        createdAt: entry.createdAt,
      });
      inserted += 1;
    }
    return { inserted };
  },
});

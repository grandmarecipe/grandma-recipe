import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./adminAuth";
import { commentReply } from "./commentReply";

const status = v.union(v.literal("approved"), v.literal("pending"), v.literal("hidden"));

export const comments = query({
  args: { token: v.string(), status: v.union(v.literal("all"), status), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(v.object({
    id: v.id("recipeComments"), slug: v.string(), name: v.string(), body: v.string(), createdAt: v.string(), status, reply: v.optional(commentReply),
  })),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const selected = args.status;
    const source = selected === "all" ? ctx.db.query("recipeComments")
      // Undefined legacy status and "approved" sort before the other enum
      // values. Both represent public comments, without requiring a migration.
      : selected === "approved" ? ctx.db.query("recipeComments").withIndex("by_status", q => q.lte("moderationStatus", "approved"))
        : ctx.db.query("recipeComments").withIndex("by_status", q => q.eq("moderationStatus", selected));
    const result = await source.order("desc").paginate({ ...args.paginationOpts, numItems: Math.min(args.paginationOpts.numItems, 100) });
    return { ...result, page: result.page.map(row => ({
      id: row._id, slug: row.slug, name: row.name, body: row.body, createdAt: row.createdAt,
      status: row.moderationStatus ?? "approved" as const,
      ...(row.reply ? { reply: row.reply } : {}),
    })) };
  },
});

export const ratings = query({
  args: { token: v.string(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(v.object({ slug: v.string(), votes: v.number(), average: v.number() })),
  handler: async (ctx, { token, paginationOpts }) => {
    await requireAdmin(ctx, token);
    const result = await ctx.db.query("recipeRatings").order("desc")
      .paginate({ ...paginationOpts, numItems: Math.min(paginationOpts.numItems, 100) });
    return { ...result, page: result.page.map(row => ({
      slug: row.slug, votes: row.count, average: row.count ? Math.round(row.sum / row.count * 10) / 10 : 0,
    })) };
  },
});

export const settings = query({
  args: { token: v.string() }, returns: v.object({ requireApproval: v.boolean() }),
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.query("commentSettings").withIndex("by_key", q => q.eq("key", "comments")).unique();
    return { requireApproval: row?.requireApproval ?? false };
  },
});

export const setRequireApproval = mutation({
  args: { token: v.string(), requireApproval: v.boolean() }, returns: v.null(),
  handler: async (ctx, { token, requireApproval }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.query("commentSettings").withIndex("by_key", q => q.eq("key", "comments")).unique();
    if (row) await ctx.db.patch(row._id, { requireApproval });
    else await ctx.db.insert("commentSettings", { key: "comments", requireApproval });
    return null;
  },
});

export const moderate = mutation({
  args: { token: v.string(), id: v.id("recipeComments"), status },
  returns: v.object({ slug: v.string(), status }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const row = await ctx.db.get(args.id);
    if (!row) throw new Error("Comment not found.");
    await ctx.db.patch(row._id, { moderationStatus: args.status });
    return { slug: row.slug, status: args.status };
  },
});

/** Author identity is fixed by the website; clients cannot impersonate readers. */
export const reply = mutation({
  args: { token: v.string(), id: v.id("recipeComments"), body: v.string() },
  returns: v.object({ slug: v.string(), reply: commentReply }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.token);
    const body = args.body.replace(/\r\n?/g, "\n").trim();
    if (body.length < 5 || body.length > 2000) {
      throw new Error("Reply must be 5–2000 characters.");
    }
    const row = await ctx.db.get(args.id);
    if (!row) throw new Error("Comment not found.");
    if (row.moderationStatus && row.moderationStatus !== "approved") {
      throw new Error("Publish the comment before replying.");
    }
    const now = new Date().toISOString();
    const reply = { body, createdAt: row.reply?.createdAt ?? now, updatedAt: now };
    await ctx.db.patch(row._id, { reply });
    return { slug: row.slug, reply };
  },
});

export const removeReply = mutation({
  args: { token: v.string(), id: v.id("recipeComments") },
  returns: v.object({ slug: v.string() }),
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    const row = await ctx.db.get(id);
    if (!row) throw new Error("Comment not found.");
    await ctx.db.patch(row._id, { reply: undefined });
    return { slug: row.slug };
  },
});

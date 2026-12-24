import { DAY, RateLimiter } from "@convex-dev/rate-limiter";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { mutation } from "./_generated/server";
import { getMemberSession } from "./memberAuth";

// Synchronous, transactional updates prevent concurrent paid requests from
// overspending a member's allowance. Each UTC calendar day starts fresh.
const limits = new RateLimiter(components.rateLimiter, {
  photo: { kind: "fixed window", rate: 10, period: DAY, start: 0 },
  recipe: { kind: "fixed window", rate: 5, period: DAY, start: 0 },
});

/** Next server only: reserve an allowance before calling the AI provider. */
export const reserve = mutation({
  args: {
    secret: v.string(),
    token: v.string(),
    kind: v.union(v.literal("photo"), v.literal("recipe")),
  },
  returns: v.object({
    ok: v.boolean(),
    code: v.union(v.literal("allowed"), v.literal("unauthorized"),
      v.literal("subscription_required"), v.literal("rate_limited")),
    retryAfter: v.number(),
  }),
  handler: async (ctx, { secret, token, kind }) => {
    const expected = process.env.CMS_IMPORT_SECRET?.trim();
    if (!expected || secret !== expected) throw new Error("Unauthorized.");
    const member = await getMemberSession(ctx, token);
    if (!member) return { ok: false, code: "unauthorized" as const, retryAfter: 0 };
    if (!member.subscribed) {
      return { ok: false, code: "subscription_required" as const, retryAfter: 0 };
    }
    // The key comes exclusively from the validated session, never request data.
    const result = await limits.limit(ctx, kind, { key: member.userId });
    return {
      ok: result.ok,
      code: result.ok ? "allowed" as const : "rate_limited" as const,
      retryAfter: result.retryAfter ?? 0,
    };
  },
});

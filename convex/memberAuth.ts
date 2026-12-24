import { v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireAdmin } from "./adminAuth";
import { hashPassword, randomToken, verifyPassword } from "./passwordUtils";

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const FRIDGE_IDEA_DAILY_LIMIT = 5;
const FRIDGE_IDEA_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Free period flag — keep in sync with src/lib/fridge-access.ts */
const FRIDGE_MEALS_FREE_FOR_ALL = true;

function memberIsSubscribed(
  subscriptionStatus: "none" | "active" | "canceled",
) {
  return FRIDGE_MEALS_FREE_FOR_ALL || subscriptionStatus === "active";
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function fridgeIdeaRemaining(generates: number[] | undefined, now = Date.now()) {
  const dayStart = Math.floor(now / FRIDGE_IDEA_WINDOW_MS) * FRIDGE_IDEA_WINDOW_MS;
  const recent = (generates || []).filter(
    (ts) => ts >= dayStart && ts <= now,
  );
  return Math.max(0, FRIDGE_IDEA_DAILY_LIMIT - recent.length);
}

export async function getMemberSession(
  ctx: QueryCtx | MutationCtx,
  token: string | undefined,
) {
  if (!token) return null;
  const session = await ctx.db
    .query("memberSessions")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
  if (!session) return null;
  if (session.expiresAt < Date.now()) return null;
  const member = await ctx.db.get(session.userId);
  if (!member) return null;
  return {
    userId: member._id,
    email: member.email,
    name: member.name,
    subscriptionStatus: member.subscriptionStatus,
    subscribed: memberIsSubscribed(member.subscriptionStatus),
    fridgeIdeaRemaining: fridgeIdeaRemaining(member.fridgeIdeaGenerates),
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

export async function requireSubscribedMember(
  ctx: QueryCtx | MutationCtx,
  token: string | undefined,
) {
  const member = await getMemberSession(ctx, token);
  if (!member) throw new Error("Unauthorized. Please sign in.");
  if (!member.subscribed) {
    throw new Error(
      "An active membership is required for Kitchen, Fridge meals, and saved recipes.",
    );
  }
  return member;
}

export const me = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, { token }) => getMemberSession(ctx, token),
});

export const signup = mutation({
  args: {
    email: v.string(),
    password: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, { email, password, name }) => {
    const normalized = normalizeEmail(email);
    if (!normalized || !normalized.includes("@")) {
      throw new Error("Enter a valid email address.");
    }
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const existing = await ctx.db
      .query("members")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();
    if (existing) {
      throw new Error("An account already exists for this email. Sign in instead.");
    }

    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    const subscriptionStatus = FRIDGE_MEALS_FREE_FOR_ALL
      ? ("active" as const)
      : ("none" as const);
    const userId = await ctx.db.insert("members", {
      email: normalized,
      passwordHash,
      name: name?.trim() || undefined,
      subscriptionStatus,
      createdAt: now,
      updatedAt: now,
    });

    const token = randomToken();
    await ctx.db.insert("memberSessions", {
      token,
      userId,
      email: normalized,
      expiresAt: Date.now() + SESSION_MS,
    });

    return {
      token,
      email: normalized,
      name: name?.trim() || undefined,
      subscriptionStatus,
      subscribed: memberIsSubscribed(subscriptionStatus),
    };
  },
});

export const login = mutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { email, password }) => {
    const normalized = normalizeEmail(email);
    const member = await ctx.db
      .query("members")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();

    if (!member || !(await verifyPassword(password, member.passwordHash))) {
      throw new Error("Invalid email or password.");
    }

    const token = randomToken();
    await ctx.db.insert("memberSessions", {
      token,
      userId: member._id,
      email: normalized,
      expiresAt: Date.now() + SESSION_MS,
    });

    return {
      token,
      email: normalized,
      name: member.name,
      subscriptionStatus: member.subscriptionStatus,
      subscribed: memberIsSubscribed(member.subscriptionStatus),
    };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("memberSessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (session) await ctx.db.delete(session._id);
    return { ok: true as const };
  },
});

export const updateProfile = mutation({
  args: {
    token: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, { token, name }) => {
    const session = await getMemberSession(ctx, token);
    if (!session) throw new Error("Unauthorized. Please sign in.");
    await ctx.db.patch(session.userId, {
      name: name?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    return {
      ok: true as const,
      name: name?.trim() || undefined,
    };
  },
});

/** Admin: list members for subscription management. */
export const listForAdmin = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token);
    const rows = await ctx.db.query("members").collect();
    return rows
      .map((row) => ({
        id: row._id,
        email: row.email,
        name: row.name,
        subscriptionStatus: row.subscriptionStatus,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
});

/** Admin: activate/cancel a member subscription (Stripe can replace later). */
export const setSubscriptionStatus = mutation({
  args: {
    token: v.string(),
    memberId: v.id("members"),
    subscriptionStatus: v.union(
      v.literal("none"),
      v.literal("active"),
      v.literal("canceled"),
    ),
  },
  handler: async (ctx, { token, memberId, subscriptionStatus }) => {
    await requireAdmin(ctx, token);
    const member = await ctx.db.get(memberId);
    if (!member) throw new Error("Member not found.");
    await ctx.db.patch(memberId, {
      subscriptionStatus,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true as const, subscriptionStatus };
  },
});

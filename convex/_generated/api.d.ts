/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminAuth from "../adminAuth.js";
import type * as amazonClicks from "../amazonClicks.js";
import type * as articles from "../articles.js";
import type * as commentReply from "../commentReply.js";
import type * as comments from "../comments.js";
import type * as crons from "../crons.js";
import type * as memberAi from "../memberAi.js";
import type * as memberAuth from "../memberAuth.js";
import type * as passwordUtils from "../passwordUtils.js";
import type * as ratings from "../ratings.js";
import type * as reviews from "../reviews.js";
import type * as savedRecipes from "../savedRecipes.js";
import type * as scheduledPublish from "../scheduledPublish.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminAuth: typeof adminAuth;
  amazonClicks: typeof amazonClicks;
  articles: typeof articles;
  commentReply: typeof commentReply;
  comments: typeof comments;
  crons: typeof crons;
  memberAi: typeof memberAi;
  memberAuth: typeof memberAuth;
  passwordUtils: typeof passwordUtils;
  ratings: typeof ratings;
  reviews: typeof reviews;
  savedRecipes: typeof savedRecipes;
  scheduledPublish: typeof scheduledPublish;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};

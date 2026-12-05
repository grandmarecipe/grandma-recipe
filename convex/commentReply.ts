import { v } from "convex/values";

/** One site-author response attached to its original reader comment. */
export const commentReply = v.object({
  body: v.string(),
  createdAt: v.string(),
  updatedAt: v.string(),
});

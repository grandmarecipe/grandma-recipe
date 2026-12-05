"use client";

import { useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { CommentReplyEditor } from "@/components/admin/CommentReplyEditor";

type Status = "approved" | "pending" | "hidden";
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" });
const button = "rounded-full border border-[#b89b79] px-4 py-2 text-sm font-semibold text-[#8b1a1a] disabled:opacity-60";
const labels: Record<Status, string> = { approved: "Public", pending: "Awaiting approval", hidden: "Hidden" };

function StarRatings({ token }: { token: string }) {
  const { results, status, loadMore } = usePaginatedQuery(api.reviews.ratings, { token }, { initialNumItems: 40 });
  return <section className="space-y-4">
    <p className="text-sm leading-relaxed text-[#6b5b4f]">Star ratings are already public. The database stores an average and vote count for each recipe, not individual voters or written reviews.</p>
    {status === "LoadingFirstPage" ? <p role="status">Loading ratings…</p> : results.length === 0 ? <p>No star ratings yet.</p> : (
      <div className="overflow-hidden rounded-2xl border border-[#d4bda2] bg-white"><table className="w-full text-left text-sm">
        <thead className="border-b border-[#e5d8c8] bg-[#fffdf9] text-[#6b5b4f]"><tr>
          <th className="px-4 py-3">Recipe</th><th className="px-4 py-3">Average</th><th className="px-4 py-3">Votes</th>
        </tr></thead><tbody>{results.map(row => <tr key={row.slug} className="border-b border-[#e5d8c8] last:border-0">
          <td className="break-words px-4 py-4"><a href={`/${row.slug}/#recipe-card`} target="_blank" rel="noopener noreferrer" className="text-[#8b1a1a] underline underline-offset-4">{row.slug.replace(/-/g, " ")}</a></td>
          <td className="whitespace-nowrap px-4 py-4 tabular-nums">{row.average} / 5</td><td className="px-4 py-4 tabular-nums">{row.votes}</td>
        </tr>)}</tbody>
      </table></div>)}
    {status === "CanLoadMore" || status === "LoadingMore" ? <button type="button" className={button} disabled={status === "LoadingMore"} onClick={() => loadMore(40)}>{status === "LoadingMore" ? "Loading…" : "More ratings"}</button> : null}
  </section>;
}

function WrittenComments({ token }: { token: string }) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const { results, status, loadMore } = usePaginatedQuery(api.reviews.comments, { token, status: filter }, { initialNumItems: 30 });

  async function moderate(id: string, status: Status) {
    setBusyId(id); setFeedback("");
    try {
      const response = await fetch("/api/admin/reviews/moderate/", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, id, status }),
      });
      if (!response.ok) throw new Error("Unable to update this comment. Check your admin session and try again.");
      setFeedback(status === "approved" ? "Comment is public." : status === "hidden" ? "Comment is hidden from the website." : "Comment is awaiting approval.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Unable to update comment."); }
    finally { setBusyId(null); }
  }

  return <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-3"><label htmlFor="review-status" className="text-sm font-medium text-[#6b5b4f]">Show comments</label>
      <select id="review-status" value={filter} onChange={event => setFilter(event.target.value as Status | "all")} className="rounded-lg border border-[#b89b79] bg-[#fffdf9] px-3 py-2 text-sm">
        <option value="all">All comments</option><option value="pending">Awaiting approval</option><option value="approved">Public</option><option value="hidden">Hidden</option>
      </select><p role="status" className="text-sm text-[#6b5b4f]">{feedback}</p>
    </div>
    {status === "LoadingFirstPage" ? <p role="status">Loading comments…</p> : results.length === 0 ? <p className="rounded-2xl border border-dashed border-[#b89b79] bg-white p-8 text-center text-[#6b5b4f]">No comments in this view.</p> : (
      <div className="space-y-4">{results.map(row => <article key={row.id} className="rounded-2xl border border-[#d4bda2] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div>
          <h2 className="font-semibold">{row.name}</h2><time dateTime={row.createdAt} className="mt-1 block text-xs text-[#6b5b4f]">{date.format(new Date(row.createdAt))}</time>
        </div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.status === "approved" ? "bg-green-100 text-green-800" : row.status === "pending" ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-700"}`}>{labels[row.status]}</span></div>
        <a href={`/${row.slug}/#comments`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block break-words text-sm font-medium text-[#8b1a1a] underline underline-offset-4">{row.slug.replace(/-/g, " ")}</a>
        <p className="my-4 whitespace-pre-wrap break-words text-sm leading-relaxed">{row.body}</p>
        <div className="flex flex-wrap gap-2">
          {row.status !== "approved" ? <button type="button" className={button} disabled={busyId !== null} onClick={() => moderate(row.id, "approved")}>{busyId === row.id ? "Saving…" : row.status === "pending" ? "Approve" : "Publish"}</button> : null}
          {row.status !== "hidden" ? <button type="button" className={button} disabled={busyId !== null} onClick={() => moderate(row.id, "hidden")}>{busyId === row.id ? "Saving…" : "Hide"}</button> : null}
        </div>
        <CommentReplyEditor token={token} commentId={row.id} isPublic={row.status === "approved"} reply={row.reply} />
      </article>)}</div>)}
    {status === "CanLoadMore" || status === "LoadingMore" ? <button type="button" className={button} disabled={status === "LoadingMore"} onClick={() => loadMore(30)}>{status === "LoadingMore" ? "Loading…" : "More comments"}</button> : null}
  </section>;
}

export default function ReviewsPage() {
  const { token } = useAdminAuth();
  const [view, setView] = useState<"comments" | "ratings">("comments");
  const [saving, setSaving] = useState(false);
  const [optimisticApproval, setOptimisticApproval] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const settings = useQuery(api.reviews.settings, token ? { token } : "skip");
  const setRequireApproval = useMutation(api.reviews.setRequireApproval);
  async function updatePolicy(requireApproval: boolean) {
    if (!token) return;
    setSaving(true); setOptimisticApproval(requireApproval); setMessage("");
    try { await setRequireApproval({ token, requireApproval }); setMessage("Comment settings saved."); }
    catch { setMessage("Unable to save settings. Please try again."); }
    finally { setSaving(false); setOptimisticApproval(null); }
  }
  return <div className="space-y-6">
    <div><h1 className="font-serif text-3xl text-[#8b1a1a]">Reviews</h1><p className="mt-2 text-sm text-[#6b5b4f]">Read visitor comments, reply as Grandma Millie, manage their visibility, and see recipe star ratings.</p></div>
    <section className="rounded-2xl border border-[#d4bda2] bg-[#fffdf9] p-5">
      <label className="flex items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={optimisticApproval ?? settings?.requireApproval ?? false} disabled={!settings || saving} onChange={event => updatePolicy(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#8b1a1a]" />Require my approval for new written comments</label>
      <p className="mt-2 text-sm text-[#6b5b4f]">{!settings ? "Loading settings…" : settings.requireApproval ? "New comments stay private until you approve them." : "New comments publish automatically after the spam checks."} Existing public comments stay public unless you hide them.</p>
      <p role="status" className="mt-2 text-sm text-[#6b5b4f]">{saving ? "Saving…" : message}</p>
    </section>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Review type">{([['comments','Written comments'],['ratings','Star ratings']] as const).map(([key,label]) => <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)} className={`${button} ${view === key ? "bg-[#8b1a1a] !text-white" : "bg-white"}`}>{label}</button>)}</div>
    {token ? view === "comments" ? <WrittenComments token={token} /> : <StarRatings token={token} /> : null}
  </div>;
}

"use client";

import { useState } from "react";
import type { RecipeComment } from "@/lib/comments";

const button = "rounded-full border border-[#b89b79] px-4 py-2 text-sm font-semibold text-[#8b1a1a] disabled:opacity-60";

export function CommentReplyEditor({
  token, commentId, isPublic, reply,
}: {
  token: string;
  commentId: string;
  isPublic: boolean;
  reply?: RecipeComment["reply"];
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function openEditor() {
    setText(reply?.body ?? "");
    setError("");
    setMessage("");
    setEditing(true);
  }

  async function save(remove: boolean) {
    if (busy) return;
    if (remove && !window.confirm("Remove Grandma Millie’s published reply? The reader’s comment will stay.")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/reviews/reply/", {
        method: remove ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, id: commentId, ...(remove ? {} : { body: text }) }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to update your reply. Please try again.");
      setEditing(false);
      setMessage(remove ? "Reply removed from the website." : reply ? "Published reply updated." : "Reply published as Grandma Millie.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update your reply. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-4 border-t border-[#e5d8c8] pt-4">
    {reply ? <div className="mb-4 rounded-xl border-l-4 border-[#8b1a1a] bg-[#fff8ee] p-4">
      <p className="text-sm font-semibold text-[#8b1a1a]">Grandma Millie <span className="ml-2 text-xs font-normal text-[#6b5b4f]">{isPublic ? "Published reply" : "Hidden with comment"}</span></p>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{reply.body}</p>
    </div> : null}
    {editing ? <form onSubmit={event => { event.preventDefault(); void save(false); }} className="space-y-3">
      <label className="block text-sm font-semibold text-[#6b5b4f]" htmlFor={`reply-${commentId}`}>Reply as Grandma Millie</label>
      <textarea id={`reply-${commentId}`} value={text} onChange={event => setText(event.target.value)} required minLength={5} maxLength={2000} rows={4} disabled={busy}
        className="w-full rounded-xl border border-[#b89b79] bg-[#fffdf9] px-3 py-3 text-sm outline-none focus:border-[#8b1a1a] disabled:opacity-60" />
      <p className="text-xs text-[#6b5b4f]">Your reply will appear beneath this reader’s comment on the recipe page.</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !isPublic || text.trim().length < 5} className={`${button} bg-[#8b1a1a] !text-white`}>{busy ? "Saving…" : reply ? "Save published reply" : "Publish reply"}</button>
        <button type="button" disabled={busy} onClick={() => { setEditing(false); setError(""); }} className={button}>Cancel</button>
      </div>
    </form> : <div className="flex flex-wrap items-center gap-2">
      {isPublic ? <button type="button" disabled={busy} onClick={openEditor} className={button}>{reply ? "Edit reply" : "Reply as Grandma Millie"}</button> : <p className="text-sm text-[#6b5b4f]">Publish this comment before replying.</p>}
      {reply ? <button type="button" disabled={busy} onClick={() => void save(true)} className={button}>{busy ? "Removing…" : "Remove reply"}</button> : null}
    </div>}
    {error ? <p role="alert" className="mt-3 text-sm text-[#8b1a1a]">{error}</p> : null}
    <p role="status" className="mt-3 text-sm text-[#5a702d]">{message}</p>
  </div>;
}

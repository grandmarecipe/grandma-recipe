"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useOptionalMemberAuth } from "@/components/member/MemberProviders";
import type { CategorySlug } from "@/lib/types";

type SaveRecipeButtonProps = {
  slug: string;
  title: string;
  category?: CategorySlug;
  featuredImage?: string;
};

export function SaveRecipeButton({
  slug,
  title,
  category,
  featuredImage,
}: SaveRecipeButtonProps) {
  const memberAuth = useOptionalMemberAuth();
  const token = memberAuth?.token ?? null;
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const saved = useQuery(
    api.savedRecipes.isSaved,
    token ? { token, slug } : "skip",
  );
  const save = useMutation(api.savedRecipes.save);
  const unsave = useMutation(api.savedRecipes.unsave);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!memberAuth?.ready) {
    return (
      <span className="rounded-full border border-border bg-[#fffdf9] px-4 py-2 text-sm font-semibold text-muted opacity-60">
        Save
      </span>
    );
  }

  if (!token) {
    return (
      <Link
        href="/account/login/"
        className="rounded-full border border-border bg-[#fffdf9] px-4 py-2 text-sm font-semibold text-accent transition hover:border-accent hover:text-accent-dark"
      >
        Sign in to save
      </Link>
    );
  }

  if (me === undefined) {
    return (
      <span className="rounded-full border border-border bg-[#fffdf9] px-4 py-2 text-sm font-semibold text-muted opacity-60">
        Save
      </span>
    );
  }

  if (!me?.subscribed) {
    return (
      <Link
        href="/account/"
        className="rounded-full border border-border bg-[#fffdf9] px-4 py-2 text-sm font-semibold text-accent transition hover:border-accent hover:text-accent-dark"
      >
        Membership to save
      </Link>
    );
  }

  const isSaved = Boolean(saved);

  async function onToggle() {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (isSaved) {
        await unsave({ token, slug });
      } else {
        await save({
          token,
          slug,
          title,
          category,
          featuredImage,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy || saved === undefined}
        onClick={() => void onToggle()}
        className={`rounded-full border px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
          isSaved
            ? "border-[#5a822b] bg-[#5a822b] text-white"
            : "border-border bg-[#fffdf9] text-accent hover:border-accent hover:text-accent-dark"
        }`}
        aria-pressed={isSaved}
      >
        {busy ? "Saving…" : isSaved ? "Saved" : "Save recipe"}
      </button>
      {error ? (
        <span className="max-w-[12rem] text-right text-xs text-red-700">
          {error}
        </span>
      ) : null}
    </span>
  );
}

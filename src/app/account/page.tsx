"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemberAuth } from "@/components/member/MemberProviders";
import { FRIDGE_MEALS_FREE_FOR_ALL } from "@/lib/fridge-access";

export default function MemberAccountPage() {
  const { token, ready, setSession, name: storedName } = useMemberAuth();
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const fridgeIdeas = useQuery(
    api.articles.listFridgeIdeasForMember,
    token && me?.subscribed ? { token } : "skip",
  );
  const logout = useMutation(api.memberAuth.logout);
  const updateProfile = useMutation(api.memberAuth.updateProfile);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const previousStatusRef = useRef<string | null>(null);
  const redirectingRef = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (!token) {
      window.location.replace("/account/login/");
    }
  }, [ready, token]);

  useEffect(() => {
    if (me === null && token) {
      setSession(null);
      window.location.replace("/account/login/");
    }
  }, [me, token, setSession]);

  useEffect(() => {
    if (!me || redirectingRef.current) return;
    const previous = previousStatusRef.current;
    previousStatusRef.current = me.subscriptionStatus;
    // When membership flips to active (admin Activate, later Stripe), open VIP kitchen.
    if (previous !== null && previous !== "active" && me.subscriptionStatus === "active") {
      redirectingRef.current = true;
      window.location.assign("/fridge-meals/");
    }
  }, [me]);

  useEffect(() => {
    if (me?.name) setName(me.name);
    else if (storedName) setName(storedName);
  }, [me?.name, storedName]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await updateProfile({ token, name });
      setSession({
        token,
        email: me?.email || "",
        name: result.name || null,
      });
      setMessage("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    if (token) {
      try {
        await logout({ token });
      } catch {
        // clear local session anyway
      }
    }
    setSession(null);
    window.location.assign("/account/login/");
  }

  if (!ready || !token || me === undefined) {
    return (
      <p className="text-center text-sm text-muted">Loading your account…</p>
    );
  }

  if (!me) {
    return (
      <p className="text-center text-sm text-muted">Redirecting to sign in…</p>
    );
  }

  const subscribed = Boolean(me.subscribed);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
        <h1 className="font-serif text-3xl text-accent">Your account</h1>
        <p className="mt-2 text-sm text-muted">{me.email}</p>
        <p className="mt-3 inline-flex rounded-full border border-border px-3 py-1 text-xs font-semibold">
          {FRIDGE_MEALS_FREE_FOR_ALL
            ? "Fridge meals: free for everyone"
            : subscribed
              ? "Subscription: active"
              : me.subscriptionStatus === "canceled"
                ? "Subscription: canceled"
                : "Subscription: not active yet"}
        </p>
        {FRIDGE_MEALS_FREE_FOR_ALL || subscribed ? (
          <p className="mt-3 text-sm text-muted">
            You have access to{" "}
            <Link href="/fridge-meals/" className="font-semibold text-accent">
              Fridge meals
            </Link>
            {FRIDGE_MEALS_FREE_FOR_ALL ? " while this kitchen is free." : "."}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Fridge meals unlocks when Grandma Recipe activates your membership.
            Stripe checkout will plug in later.
          </p>
        )}
      </div>

      <form
        onSubmit={onSave}
        className="space-y-4 rounded-2xl border border-border bg-white p-6 shadow-sm"
      >
        <h2 className="font-serif text-xl text-accent">Profile</h2>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Display name</span>
          <input
            type="text"
            autoComplete="name"
            className="w-full rounded-xl border border-border px-3 py-2.5"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {message ? <p className="text-sm text-[#5a822b]">{message}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#5a822b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>

      {subscribed ? (
        <div className="space-y-3 rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h2 className="font-serif text-xl text-accent">
            Your fridge recipe ideas
          </h2>
          <p className="text-sm text-muted">
            When Grandma Millie&apos;s kitchen finishes a recipe from your fridge
            ideas, the public link appears here.
          </p>
          {fridgeIdeas === undefined ? (
            <p className="text-sm text-muted">Loading your ideas…</p>
          ) : fridgeIdeas.length === 0 ? (
            <p className="text-sm text-muted">
              No fridge ideas yet.{" "}
              <Link href="/fridge-meals/" className="font-semibold text-accent">
                Open Fridge meals
              </Link>{" "}
              to generate one.
            </p>
          ) : (
            <ul className="space-y-3">
              {fridgeIdeas.map((idea) => (
                <li
                  key={idea.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f0e6da] bg-[#fffdf9] px-3 py-3"
                >
                  <div>
                    <div className="font-semibold text-foreground">
                      {idea.title}
                    </div>
                    <div className="text-xs text-muted">
                      {idea.status === "published"
                        ? "Ready on Grandma Recipe"
                        : "Grandma Millie is preparing this for the site"}
                    </div>
                  </div>
                  {idea.status === "published" ? (
                    <Link
                      href={`/${idea.slug}/`}
                      className="rounded-full bg-[#5a822b] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Open recipe
                    </Link>
                  ) : (
                    <span className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted">
                      Coming soon
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/fridge-meals/"
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground hover:border-accent hover:text-accent"
        >
          Fridge meals
        </Link>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-muted hover:border-accent hover:text-accent"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemberAuth } from "@/components/member/MemberProviders";

type AccountTab = "profile" | "saved" | "fridge";

export default function MemberAccountPage() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: AccountTab = useMemo(() => {
    if (tabParam === "saved" || tabParam === "fridge") return tabParam;
    return "profile";
  }, [tabParam]);

  const { token, ready, setSession, name: storedName } = useMemberAuth();
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const fridgeIdeas = useQuery(
    api.articles.listFridgeIdeasForMember,
    token && me?.subscribed ? { token } : "skip",
  );
  const savedRecipes = useQuery(
    api.savedRecipes.listForMember,
    token && me?.subscribed ? { token } : "skip",
  );
  const updateProfile = useMutation(api.memberAuth.updateProfile);
  const unsave = useMutation(api.savedRecipes.unsave);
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
    if (
      previous !== null &&
      previous !== "active" &&
      me.subscriptionStatus === "active"
    ) {
      redirectingRef.current = true;
      window.location.assign("/kitchen/");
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

  async function onUnsave(slug: string) {
    if (!token) return;
    try {
      await unsave({ token, slug });
    } catch {
      // ignore
    }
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
      {tab === "profile" ? (
        <>
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h1 className="font-serif text-3xl text-accent">Profile</h1>
            <p className="mt-2 text-sm text-muted">{me.email}</p>
            <p className="mt-3 inline-flex rounded-full border border-border px-3 py-1 text-xs font-semibold">
              {subscribed
                ? "Membership: active"
                : me.subscriptionStatus === "canceled"
                  ? "Membership: canceled"
                  : "Membership: not active yet"}
            </p>
            {subscribed ? (
              <p className="mt-3 text-sm text-muted">
                Use the sidebar to open Kitchen, Fridge meals, and your saved
                recipes.
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">
                Kitchen, Fridge meals, and saved recipes unlock when Grandma
                Recipe activates your membership.
              </p>
            )}
          </div>

          <form
            onSubmit={onSave}
            className="space-y-4 rounded-2xl border border-border bg-white p-6 shadow-sm"
          >
            <h2 className="font-serif text-xl text-accent">Display name</h2>
            <label className="block text-sm">
              <span className="mb-1.5 block font-semibold">Name</span>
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
        </>
      ) : null}

      {tab === "saved" ? (
        <div className="space-y-3 rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h1 className="font-serif text-3xl text-accent">Saved recipes</h1>
          {!subscribed ? (
            <p className="mt-2 text-sm text-muted">
              Activate membership to save recipes from the site into this tab.
            </p>
          ) : savedRecipes === undefined ? (
            <p className="mt-2 text-sm text-muted">Loading saved recipes…</p>
          ) : savedRecipes.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              No saved recipes yet. Open any recipe and tap Save recipe.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {savedRecipes.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f0e6da] bg-[#fffdf9] px-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.featuredImage ? (
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                        <Image
                          src={item.featuredImage}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="56px"
                        />
                      </div>
                    ) : null}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-foreground">
                        {item.title}
                      </div>
                      {item.category ? (
                        <div className="text-xs capitalize text-muted">
                          {item.category}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/${item.slug}/`}
                      className="rounded-full bg-[#5a822b] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      onClick={() => void onUnsave(item.slug)}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted hover:border-accent hover:text-accent"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab === "fridge" ? (
        <div className="space-y-3 rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h1 className="font-serif text-3xl text-accent">Fridge ideas</h1>
          {!subscribed ? (
            <p className="mt-2 text-sm text-muted">
              Membership unlocks Fridge meals idea drafts here.
            </p>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">
                When Grandma Millie&apos;s kitchen finishes a recipe from your
                fridge ideas, the public link appears here.
              </p>
              {fridgeIdeas === undefined ? (
                <p className="text-sm text-muted">Loading your ideas…</p>
              ) : fridgeIdeas.length === 0 ? (
                <p className="text-sm text-muted">
                  No fridge ideas yet. Open{" "}
                  <Link
                    href="/fridge-meals/"
                    className="font-semibold text-accent"
                  >
                    Fridge meals
                  </Link>{" "}
                  from the sidebar to generate one.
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
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

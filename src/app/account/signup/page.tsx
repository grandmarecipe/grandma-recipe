"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useMemberAuth } from "@/components/member/MemberProviders";
import { FRIDGE_MEALS_FREE_FOR_ALL } from "@/lib/fridge-access";

export default function MemberSignupPage() {
  const signup = useMutation(api.memberAuth.signup);
  const { setSession, ready, token } = useMemberAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && token) window.location.replace("/account/");
  }, [ready, token]);


  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await signup({
        email,
        password,
        name: name.trim() || undefined,
      });
      setSession({
        token: result.token,
        email: result.email,
        name: result.name || null,
      });
      window.location.assign(
        result.subscribed ? "/kitchen/" : "/account/",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
      <h1 className="font-serif text-3xl text-accent">Create your account</h1>
      <p className="mt-2 text-sm text-muted">
        {FRIDGE_MEALS_FREE_FOR_ALL
          ? "Create a free account to use Kitchen, Fridge meals, and saved recipes. Sign in whenever you return."
          : "Create a free account. Kitchen, Fridge meals, and saved recipes unlock when Grandma Recipe activates your membership."}
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Name (optional)</span>
          <input
            type="text"
            autoComplete="name"
            className="w-full rounded-xl border border-border px-3 py-2.5"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            className="w-full rounded-xl border border-border px-3 py-2.5"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Password</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="w-full rounded-xl border border-border px-3 py-2.5"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">
            At least 8 characters.
          </span>
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#5a822b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/account/login/" className="font-semibold text-accent">
          Sign in
        </Link>
      </p>
    </div>
  );
}

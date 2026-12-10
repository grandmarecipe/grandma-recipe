"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useMemberAuth } from "@/components/member/MemberProviders";

function destinationForMember(subscribed: boolean) {
  return subscribed ? "/kitchen/" : "/account/";
}

export default function MemberLoginPage() {
  const login = useMutation(api.memberAuth.login);
  const { setSession, ready, token } = useMemberAuth();
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || !token || me === undefined) return;
    if (me) {
      window.location.replace(destinationForMember(me.subscribed));
    }
  }, [ready, token, me]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await login({ email, password });
      setSession({
        token: result.token,
        email: result.email,
        name: result.name || null,
      });
      window.location.assign(destinationForMember(result.subscribed));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
      <h1 className="font-serif text-3xl text-accent">Sign in</h1>
      <p className="mt-2 text-sm text-muted">
        Access your member profile, Kitchen, Fridge meals, and saved recipes.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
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
            autoComplete="current-password"
            className="w-full rounded-xl border border-border px-3 py-2.5"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#5a822b] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/account/signup/" className="font-semibold text-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}

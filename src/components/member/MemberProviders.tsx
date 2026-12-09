"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import {
  MEMBER_SESSION_EVENT,
  MEMBER_SESSION_STORAGE_KEY,
} from "@/lib/member-session";

type MemberAuthState = {
  token: string | null;
  email: string | null;
  name: string | null;
  setSession: (
    session: { token: string; email: string; name?: string | null } | null,
  ) => void;
  ready: boolean;
};

const MemberAuthContext = createContext<MemberAuthState | null>(null);

let convexClient: ConvexReactClient | null = null;

function getConvexClient() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return null;
  if (!convexClient) convexClient = new ConvexReactClient(url);
  return convexClient;
}

export function MemberProviders({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => getConvexClient(), []);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MEMBER_SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          token?: string;
          email?: string;
          name?: string | null;
        };
        if (parsed.token && parsed.email) {
          setToken(parsed.token);
          setEmail(parsed.email);
          setName(parsed.name || null);
        }
      }
    } catch {
      // ignore corrupt storage
    }
    setReady(true);
  }, []);

  function setSession(
    session: { token: string; email: string; name?: string | null } | null,
  ) {
    if (!session) {
      window.localStorage.removeItem(MEMBER_SESSION_STORAGE_KEY);
      window.dispatchEvent(new Event(MEMBER_SESSION_EVENT));
      setToken(null);
      setEmail(null);
      setName(null);
      return;
    }
    const next = {
      token: session.token,
      email: session.email,
      name: session.name || null,
    };
    window.localStorage.setItem(
      MEMBER_SESSION_STORAGE_KEY,
      JSON.stringify(next),
    );
    window.dispatchEvent(new Event(MEMBER_SESSION_EVENT));
    setToken(next.token);
    setEmail(next.email);
    setName(next.name);
  }

  const value: MemberAuthState = { token, email, name, setSession, ready };

  const body = (
    <MemberAuthContext.Provider value={value}>
      {children}
    </MemberAuthContext.Provider>
  );

  if (!client) {
    return body;
  }

  return <ConvexProvider client={client}>{body}</ConvexProvider>;
}

export function useMemberAuth() {
  const ctx = useContext(MemberAuthContext);
  if (!ctx) {
    throw new Error("useMemberAuth must be used inside MemberProviders");
  }
  return ctx;
}

/** Safe for Header when Convex URL is missing or outside provider. */
export function useOptionalMemberAuth() {
  return useContext(MemberAuthContext);
}

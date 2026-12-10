"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useOptionalMemberAuth } from "@/components/member/MemberProviders";

type NavItem = {
  href: string;
  label: string;
  match: (pathname: string, tab: string | null) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/account/",
    label: "Profile",
    match: (pathname, tab) =>
      pathname.startsWith("/account") &&
      !pathname.includes("/login") &&
      !pathname.includes("/signup") &&
      (!tab || tab === "profile"),
  },
  {
    href: "/account/?tab=saved",
    label: "Saved recipes",
    match: (pathname, tab) =>
      pathname.startsWith("/account") && tab === "saved",
  },
  {
    href: "/account/?tab=fridge",
    label: "Fridge ideas",
    match: (pathname, tab) =>
      pathname.startsWith("/account") && tab === "fridge",
  },
  {
    href: "/kitchen/",
    label: "Kitchen",
    match: (pathname) => pathname.startsWith("/kitchen"),
  },
  {
    href: "/fridge-meals/",
    label: "Fridge meals",
    match: (pathname) => pathname.startsWith("/fridge-meals"),
  },
];

export function MemberSidebar({
  mobileOpen,
  onClose,
}: {
  mobileOpen?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const memberAuth = useOptionalMemberAuth();
  const token = memberAuth?.token ?? null;
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const logout = useMutation(api.memberAuth.logout);

  async function onLogout() {
    if (token) {
      try {
        await logout({ token });
      } catch {
        // clear anyway
      }
    }
    memberAuth?.setSession(null);
    onClose?.();
    window.location.assign("/account/login/");
  }

  const nav = (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#e5d8c8] px-4 py-4">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
          Member area
        </p>
        <p className="mt-1 truncate font-serif text-xl text-[#7a1f1f]">
          {me?.name?.trim() || "Your kitchen"}
        </p>
        {me?.email ? (
          <p className="mt-0.5 truncate text-xs text-[#6b5b4f]">{me.email}</p>
        ) : null}
        {me ? (
          <p className="mt-2 inline-flex rounded-full border border-[#e5d8c8] px-2.5 py-0.5 text-[0.65rem] font-semibold text-[#6b5b4f]">
            {me.subscribed ? "Membership active" : "Membership pending"}
          </p>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Member sections">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname, tab);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => onClose?.()}
              className={`block rounded-xl px-3 py-2.5 text-sm transition ${
                active
                  ? "bg-accent font-semibold !text-white"
                  : "font-medium text-[#2a1d14] hover:bg-[#faf4eb] hover:text-accent"
              }`}
              aria-current={active ? "page" : undefined}
            >
              <span className={active ? "!text-white" : undefined}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#e5d8c8] p-3">
        <Link
          href="/"
          onClick={() => onClose?.()}
          className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#6b5b4f] hover:bg-[#faf4eb] hover:text-accent"
        >
          Back to recipes
        </Link>
        {token ? (
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#6b5b4f] hover:bg-[#faf4eb] hover:text-accent"
          >
            Sign out
          </button>
        ) : (
          <Link
            href="/account/login/"
            onClick={() => onClose?.()}
            className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#6b5b4f] hover:bg-[#faf4eb] hover:text-accent"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 rounded-3xl border border-[#e5d8c8] bg-white shadow-sm lg:block">
        {nav}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/35"
            aria-label="Close menu"
            onClick={() => onClose?.()}
          />
          <aside className="absolute inset-y-0 left-0 w-[min(18rem,88vw)] overflow-y-auto bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e5d8c8] px-4 py-3">
              <p className="font-serif text-lg text-[#7a1f1f]">Menu</p>
              <button
                type="button"
                onClick={() => onClose?.()}
                className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted"
              >
                Close
              </button>
            </div>
            {nav}
          </aside>
        </div>
      ) : null}
    </>
  );
}

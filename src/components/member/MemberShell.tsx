"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MemberSidebar } from "./MemberSidebar";

function MemberShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthPage =
    pathname.startsWith("/account/login") ||
    pathname.startsWith("/account/signup");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isAuthPage) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">{children}</div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
        <p className="font-serif text-2xl text-[#7a1f1f]">Member area</p>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-full border border-border bg-white px-4 py-2 text-sm font-semibold text-foreground"
        >
          Menu
        </button>
      </div>
      <div className="flex items-start gap-6">
        <MemberSidebar
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function MemberShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted">
          Loading…
        </div>
      }
    >
      <MemberShellInner>{children}</MemberShellInner>
    </Suspense>
  );
}

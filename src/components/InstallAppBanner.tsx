"use client";

import { useEffect, useState } from "react";
import { useOptionalMemberAuth } from "@/components/member/MemberProviders";

const STORAGE_KEY = "grandma-install-banner-dismissed-v1";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function InstallAppBanner() {
  const memberAuth = useOptionalMemberAuth();
  const loggedIn = Boolean(memberAuth?.ready && memberAuth.token);
  const [visible, setVisible] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!loggedIn) {
      setVisible(false);
      return;
    }
    if (isStandalone()) return;
    if (localStorage.getItem(STORAGE_KEY) === "1") return;

    if (isIos()) {
      setVisible(true);
      return;
    }

    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    // Register SW so Chrome can offer install.
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore registration failures
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, [loggedIn]);

  function dismiss() {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
    setIosHelp(false);
  }

  async function onInstall() {
    if (isIos()) {
      if (iosHelp) {
        dismiss();
        return;
      }
      setIosHelp(true);
      return;
    }
    if (!deferred) return;
    await deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {
      // ignore
    }
    setDeferred(null);
    dismiss();
  }

  if (!loggedIn || !visible) return null;

  return (
    <div className="no-print fixed inset-x-0 bottom-[4.75rem] z-[60] px-3 lg:bottom-4">
      <div className="mx-auto flex max-w-lg flex-col gap-3 rounded-2xl border border-[rgba(198,161,91,0.45)] bg-[#fffdf9] p-4 shadow-xl sm:max-w-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[#c6a15b]">
              Install app
            </p>
            <p className="mt-1 font-serif text-xl text-[#7a1f1f]">
              Add Grandma Recipe to your Home Screen
            </p>
            <p className="mt-1 text-sm text-[#6b5b4f]">
              Open recipes, Kitchen, and Fridge meals like a phone app.
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted"
            aria-label="Dismiss install banner"
          >
            Not now
          </button>
        </div>

        {iosHelp ? (
          <ol className="space-y-2 rounded-xl border border-[#f0e6da] bg-white px-3 py-3 text-sm text-[#3d2b1f]">
            <li>1. Tap the Share button in Safari (square with an arrow).</li>
            <li>2. Scroll and tap Add to Home Screen.</li>
            <li>3. Tap Add. Grandma Recipe appears on your Home Screen.</li>
          </ol>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void onInstall()}
            className="rounded-full bg-[#5a822b] px-4 py-2.5 text-sm font-semibold text-white"
          >
            {isIos()
              ? iosHelp
                ? "Done"
                : "Show iPhone steps"
              : "Install on this phone"}
          </button>
          {isIos() && iosHelp ? (
            <button
              type="button"
              onClick={dismiss}
              className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-muted"
            >
              Close
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Registers the service worker even when the banner is dismissed. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // ignore
    });
  }, []);
  return null;
}

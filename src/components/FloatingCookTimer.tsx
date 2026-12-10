"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useOptionalMemberAuth } from "@/components/member/MemberProviders";

function formatCountdown(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function notifyDone() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.([200, 100, 200]);
    }
  } catch {
    // ignore
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 400);
  } catch {
    // ignore
  }
}

const QUICK_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];

export function FloatingCookTimer() {
  const pathname = usePathname();
  const memberAuth = useOptionalMemberAuth();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const endAtRef = useRef<number | null>(null);

  const running = remaining !== null && remaining > 0;
  const loggedIn = Boolean(memberAuth?.ready && memberAuth.token);
  const hideOnPrint = pathname.startsWith("/print");
  const hideOnAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    if (endAtRef.current == null) return;
    function tick() {
      const endAt = endAtRef.current;
      if (endAt == null) return;
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (next <= 0) {
        endAtRef.current = null;
        setRemaining(null);
        setDone(true);
        setOpen(true);
        notifyDone();
        return;
      }
      setRemaining(next);
    }
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running]);

  function start(mins: number) {
    const safe = Math.min(180, Math.max(1, Math.round(mins)));
    setMinutes(safe);
    setDone(false);
    endAtRef.current = Date.now() + safe * 60 * 1000;
    setRemaining(safe * 60);
    setOpen(true);
  }

  function stop() {
    endAtRef.current = null;
    setRemaining(null);
    setDone(false);
  }

  if (!loggedIn || hideOnPrint || hideOnAdmin) return null;

  return (
    <div className="no-print fixed bottom-[5.25rem] right-3 z-[65] flex flex-col items-end gap-2 lg:bottom-5 lg:right-5">
      {open ? (
        <div className="w-[min(18.5rem,calc(100vw-1.5rem))] rounded-2xl border border-[rgba(198,161,91,0.45)] bg-[#fffdf9] p-4 shadow-[0_18px_40px_rgba(42,29,20,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-[#c6a15b]">
                Cook timer
              </p>
              <p className="mt-1 font-serif text-xl text-[#7a1f1f]">
                {running
                  ? formatCountdown(remaining ?? 0)
                  : done
                    ? "Time\u2019s up"
                    : "Set a wait"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-muted"
              aria-label="Minimize timer"
            >
              Hide
            </button>
          </div>

          {running ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={stop}
                className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted"
              >
                Stop
              </button>
            </div>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_MINUTES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => start(value)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      minutes === value
                        ? "bg-accent !text-white"
                        : "border border-border bg-white text-[#2a1d14] hover:border-accent"
                    }`}
                  >
                    {value}m
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <label className="sr-only" htmlFor="floating-cook-minutes">
                  Minutes
                </label>
                <input
                  id="floating-cook-minutes"
                  type="number"
                  min={1}
                  max={180}
                  value={minutes}
                  onChange={(event) =>
                    setMinutes(Number(event.target.value) || 1)
                  }
                  className="w-20 rounded-xl border border-border bg-white px-2 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => start(minutes)}
                  className="rounded-full bg-accent px-4 py-2 text-sm font-semibold !text-white"
                >
                  Start
                </button>
              </div>
              {done ? (
                <p className="mt-2 text-xs font-semibold text-[#5a822b]">
                  Your wait is done. Start another if you need it.
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`inline-flex h-14 min-w-14 items-center justify-center gap-2 rounded-full border border-[rgba(198,161,91,0.5)] bg-accent px-4 text-sm font-bold !text-white shadow-[0_12px_28px_rgba(196,92,38,0.4)] transition hover:brightness-105 ${
          running ? "pl-3.5 pr-4" : ""
        }`}
        aria-label={open ? "Close cook timer" : "Open cook timer"}
        aria-expanded={open}
      >
        <span aria-hidden className="text-lg leading-none">
          ⏱
        </span>
        {running ? (
          <span className="!text-white tabular-nums">
            {formatCountdown(remaining ?? 0)}
          </span>
        ) : (
          <span className="!text-white">Timer</span>
        )}
      </button>
    </div>
  );
}

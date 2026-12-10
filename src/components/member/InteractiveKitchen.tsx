"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemberAuth } from "@/components/member/MemberProviders";
import {
  KITCHEN_INGREDIENTS,
  searchKitchenIngredients,
  type KitchenIngredient,
} from "@/lib/kitchen-ingredients";

type PotItem = KitchenIngredient & { instanceId: string };

function GateCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="kitchen-3d-panel mx-auto max-w-lg p-6 text-center sm:p-8">
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
        Member kitchen
      </p>
      <h1 className="mt-2 font-serif text-3xl text-[#7a1f1f]">{title}</h1>
      {children}
    </div>
  );
}

function CookingPot({
  pot,
  tossing,
  hot,
}: {
  pot: PotItem[];
  tossing: boolean;
  hot: boolean;
}) {
  return (
    <div
      className={`kitchen-3d-pot ${tossing ? "is-tossing" : ""}`}
      aria-hidden
    >
      <span className="kitchen-3d-pot-shadow" />
      <span className="kitchen-3d-pot-handle left" />
      <span className="kitchen-3d-pot-handle right" />
      <div className="kitchen-3d-pot-body" />
      <div className="kitchen-3d-pot-rim" />
      <div
        className={`kitchen-3d-pot-soup ${pot.length === 0 ? "is-empty" : ""}`}
      >
        <div className="kitchen-3d-pot-bits">
          {pot.slice(-8).map((item) => (
            <span key={item.instanceId}>{item.emoji}</span>
          ))}
        </div>
      </div>
      <div className={`kitchen-3d-steam ${hot ? "is-on" : ""}`}>
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function InteractiveKitchen() {
  const { token, ready } = useMemberAuth();
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const [query, setQuery] = useState("");
  const [pot, setPot] = useState<PotItem[]>([]);
  const [tossId, setTossId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const catalog = useMemo(() => searchKitchenIngredients(query), [query]);

  function addToPot(item: KitchenIngredient) {
    const instanceId = `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setTossId(instanceId);
    setPot((prev) => [...prev, { ...item, instanceId }]);
    window.setTimeout(() => setTossId(null), 450);
  }

  function removeFromPot(instanceId: string) {
    setPot((prev) => prev.filter((item) => item.instanceId !== instanceId));
  }

  if (!ready || (token && me === undefined)) {
    return (
      <p className="py-16 text-center text-sm text-muted">Opening Kitchen…</p>
    );
  }

  if (!token || !me) {
    return (
      <GateCard title="Interactive Kitchen">
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[#6b5b4f]">
          Sign in to drag onions, tomatoes, and more into Grandma&apos;s pot on
          the granite table.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/account/login/"
            className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold !text-white"
          >
            Sign in
          </Link>
          <Link
            href="/account/signup/"
            className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground"
          >
            Create account
          </Link>
        </div>
      </GateCard>
    );
  }

  if (!me.subscribed) {
    return (
      <GateCard title="Membership required">
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[#6b5b4f]">
          You are signed in as{" "}
          <span className="font-semibold text-[#2a1d14]">{me.email}</span>.
          Kitchen unlocks with an active membership.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/account/"
            className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold !text-white"
          >
            View account
          </Link>
        </div>
      </GateCard>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="kitchen-3d-panel px-5 py-6 sm:px-8">
        <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
          Granite cook table
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#7a1f1f] sm:text-4xl">
          Kitchen
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#6b5b4f] sm:text-base">
          The granite table is right in front of you. Put the pot on it, keep
          ingredients on the board, and toss what you need into the pot.
        </p>
      </header>

      <section className="kitchen-3d-stage kitchen-table-front" aria-label="Granite kitchen table">
        <div className="kitchen-3d-photo">
          <Image
            src="/kitchen/granite-table-front.jpg"
            alt="Front-facing polished granite kitchen table"
            fill
            className="object-cover object-[center_70%]"
            sizes="(max-width: 896px) 100vw, 896px"
            priority
          />
          <div className="kitchen-3d-photo-shade kitchen-table-shade" />
        </div>

        <div className="kitchen-table-play">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              const id = event.dataTransfer.getData(
                "application/x-kitchen-ingredient",
              );
              const item = KITCHEN_INGREDIENTS.find((row) => row.id === id);
              if (item) addToPot(item);
            }}
            className={`kitchen-3d-pot-zone kitchen-table-pot ${dragOver || pot.length > 0 ? "is-hot" : ""}`}
          >
            <CookingPot
              pot={pot}
              tossing={Boolean(tossId)}
              hot={pot.length > 0}
            />
            <div className="kitchen-3d-caption">
              <p className="font-serif text-xl">Pot on the table</p>
              <p className="mt-0.5 text-xs font-medium">
                {pot.length === 0
                  ? "Empty. Drop something in."
                  : `${pot.length} ingredient${pot.length === 1 ? "" : "s"} in the pot`}
              </p>
            </div>
          </div>

          <div className="kitchen-3d-tray kitchen-table-board">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#8b6a3f]">
              Ingredients
            </p>
            <div className="kitchen-table-board-row mt-1.5">
              {KITCHEN_INGREDIENTS.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable
                  title={item.name}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      "application/x-kitchen-ingredient",
                      item.id,
                    );
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => addToPot(item)}
                  className="kitchen-3d-chip tiny"
                >
                  <span className="kitchen-3d-emoji" aria-hidden>
                    {item.emoji}
                  </span>
                  <span className="max-w-[3.2rem] truncate">{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="kitchen-3d-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl text-[#7a1f1f]">In the pot</h2>
          <button
            type="button"
            disabled={pot.length === 0}
            onClick={() => setPot([])}
            className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted shadow-sm disabled:opacity-40"
          >
            Clear pot
          </button>
        </div>
        {pot.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nothing cooking yet.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {pot.map((item) => (
              <li key={item.instanceId}>
                <button
                  type="button"
                  onClick={() => removeFromPot(item.instanceId)}
                  className={`kitchen-3d-chip compact ${
                    tossId === item.instanceId ? "ring-2 ring-accent" : ""
                  }`}
                  title="Remove"
                >
                  <span className="kitchen-3d-emoji" aria-hidden>
                    {item.emoji}
                  </span>
                  {item.name}
                  <span className="text-xs text-muted">×</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="kitchen-3d-panel sticky bottom-[4.75rem] z-20 p-4 shadow-lg sm:static sm:bottom-auto">
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-[#2a1d14]">
            Search ingredients
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Onion, tomato, chicken…"
            className="w-full rounded-xl border border-border bg-white px-3 py-2.5 shadow-inner"
          />
        </label>
        <div className="mt-3 flex max-h-48 flex-wrap gap-2 overflow-y-auto pb-1">
          {catalog.length === 0 ? (
            <p className="text-sm text-muted">No matches. Try another word.</p>
          ) : (
            catalog.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => addToPot(item)}
                className="kitchen-3d-chip compact"
              >
                <span className="kitchen-3d-emoji" aria-hidden>
                  {item.emoji}
                </span>
                {item.name}
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { createPortal } from "react-dom";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useMemberAuth } from "./MemberProviders";
import {
  FRIDGE_MEALS_FREE_FOR_ALL,
  memberHasFridgeAccess,
} from "@/lib/fridge-access";
import type {
  FridgeInventedIdea,
  FridgeMealsResult,
  FridgeSiteMatch,
} from "@/lib/fridge-meals";

const VIP_IMAGES = {
  hero: "/fridge-meals/hero-kitchen.jpg",
  prep: "/fridge-meals/prep-counter.jpg",
  fridge: "/fridge-meals/open-fridge.jpg",
} as const;

type AnalyzeResponse = FridgeMealsResult & {
  error?: string;
  code?: string;
  catalogSize?: number;
};

type GeneratedFridgeRecipe = {
  id: string | null;
  slug: string;
  title: string;
  excerpt?: string;
  category?: string;
  ingredients: string[];
  instructions: string[];
  prepTime?: string;
  cookTime?: string;
  totalTime?: string;
  servings?: string;
  status: "draft" | "published";
};

const MAX_BYTES = 4 * 1024 * 1024;

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function VipBadge({ label = "Member exclusive" }: { label?: string }) {
  return (
    <span className="fridge-vip-badge">
      <span className="fridge-vip-badge-dot" aria-hidden />
      {label}
    </span>
  );
}

function GateShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="fridge-vip mx-auto max-w-xl px-1">
      <div className="fridge-vip-gate !p-0">
        <div className="relative h-44 overflow-hidden sm:h-52">
          <Image
            src={VIP_IMAGES.hero}
            alt="Grandma cooking in a warm kitchen"
            fill
            className="object-cover object-[center_28%]"
            sizes="(max-width: 640px) 100vw, 36rem"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#f7efe4] via-[rgba(247,239,228,0.35)] to-transparent" />
        </div>
        <div className="relative z-[1] px-5 pb-8 pt-2 sm:px-8">
          <VipBadge />
          <h1 className="mt-4 font-serif text-3xl text-[#7a1f1f] sm:text-4xl">
            {title}
          </h1>
          {children}
        </div>
      </div>
    </div>
  );
}

export function FridgeMealsMemberPanel() {
  const { token, ready } = useMemberAuth();
  const me = useQuery(api.memberAuth.me, token ? { token } : "skip");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [generateBusy, setGenerateBusy] = useState(false);
  const [generateStep, setGenerateStep] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generatedRecipe, setGeneratedRecipe] =
    useState<GeneratedFridgeRecipe | null>(null);
  const [activeIdea, setActiveIdea] = useState<FridgeInventedIdea | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const onPickFile = useCallback((next: File | null) => {
    setError(null);
    setResult(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if (!next) {
      setFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (!next.type.startsWith("image/")) {
      setError("Choose an image file (JPEG, PNG, or WebP).");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (next.size > MAX_BYTES) {
      setError("Image is too large. Keep under about 4MB.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(next);
    previewUrlRef.current = url;
    setFile(next);
    setPreviewUrl(url);
  }, []);

  const onDragEnter = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setDragging(true);
  }, []);

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
  }, []);

  const onDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      dragDepthRef.current = 0;
      setDragging(false);
      const dropped = event.dataTransfer.files?.[0] || null;
      onPickFile(dropped);
    },
    [onPickFile],
  );

  async function analyze() {
    if (!FRIDGE_MEALS_FREE_FOR_ALL && !token) {
      setError("Sign in required.");
      return;
    }
    if (!file) {
      setError("Add a fridge or ingredient photo first.");
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const imageBase64 = await fileToBase64(file);
      const res = await fetch("/api/fridge-meals/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(token ? { token } : {}),
          imageBase64,
          mimeType: file.type || "image/jpeg",
        }),
      });
      const json = (await res.json()) as AnalyzeResponse;
      if (!res.ok) {
        throw new Error(json.error || "Analysis failed.");
      }
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  function closeGenerateModal() {
    if (generateBusy) return;
    setActiveIdea(null);
    setGeneratedRecipe(null);
    setGenerateError(null);
    setGenerateStep(null);
  }

  async function generateIdea(idea: FridgeInventedIdea) {
    if (generateBusy) return;
    setActiveIdea(idea);
    setGeneratedRecipe(null);
    setGenerateError(null);
    if (!token) {
      setGenerateStep(null);
      setGenerateError(
        "Create a free account or sign in to generate and save this recipe.",
      );
      return;
    }
    setGenerateBusy(true);
    setGenerateStep("Writing recipe…");
    try {
      const res = await fetch("/api/fridge-meals/generate-idea/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          title: idea.title,
          whyItFits: idea.whyItFits,
          missingOptionalIngredients: idea.missingOptionalIngredients,
          fridgeIngredients: result?.ingredients || [],
        }),
      });
      setGenerateStep("Saving draft for Grandma…");
      const json = (await res.json()) as {
        error?: string;
        recipe?: GeneratedFridgeRecipe;
        reused?: boolean;
        published?: boolean;
      };
      if (!res.ok || !json.recipe) {
        throw new Error(json.error || "Could not generate that recipe.");
      }
      setGenerateStep("Ready");
      setGeneratedRecipe(json.recipe);
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Could not generate that recipe.",
      );
      setGenerateStep(null);
    } finally {
      setGenerateBusy(false);
    }
  }

  if (!ready || (token && me === undefined)) {
    return (
      <div className="fridge-vip mx-auto max-w-xl py-16 text-center">
        <p className="text-sm tracking-wide text-[#6b5b4f]">
          Opening your kitchen…
        </p>
      </div>
    );
  }

  if (!FRIDGE_MEALS_FREE_FOR_ALL && (!token || !me)) {
    return (
      <GateShell title="Your private kitchen">
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#6b5b4f]">
          Fridge meals is a premium Grandma Recipe perk. Sign in to turn a
          fridge photo into recipes from our kitchen and fresh ideas just for
          you.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/account/login/" className="fridge-vip-cta">
            Sign in
          </Link>
          <Link href="/account/signup/" className="fridge-vip-ghost">
            Create account
          </Link>
        </div>
      </GateShell>
    );
  }

  if (
    !FRIDGE_MEALS_FREE_FOR_ALL &&
    me &&
    !memberHasFridgeAccess(me.subscriptionStatus)
  ) {
    return (
      <GateShell title="Membership required">
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#6b5b4f]">
          You are signed in as{" "}
          <span className="font-semibold text-[#2a1d14]">{me.email}</span>, but
          Fridge meals unlocks with an active membership.
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#6b5b4f]">
          Once your plan is activated, this private kitchen opens for you.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/account/" className="fridge-vip-cta">
            View account
          </Link>
          <Link href="/" className="fridge-vip-ghost">
            Browse recipes
          </Link>
        </div>
      </GateShell>
    );
  }

  const memberName = me
    ? me.name?.trim() || me.email.split("@")[0]
    : null;

  return (
    <div className="fridge-vip mx-auto max-w-4xl space-y-8">
      <header className="fridge-vip-hero">
        <div className="fridge-vip-hero-media" aria-hidden>
          <Image
            src={VIP_IMAGES.hero}
            alt=""
            fill
            className="object-cover object-[center_30%]"
            sizes="(max-width: 896px) 100vw, 896px"
            priority
          />
        </div>
        <div className="relative z-[2] flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <VipBadge
              label={FRIDGE_MEALS_FREE_FOR_ALL ? "Open kitchen" : "VIP kitchen"}
            />
            <h1 className="mt-4 font-serif text-3xl leading-tight text-[#fff8ee] sm:text-4xl md:text-[2.75rem]">
              Fridge meals
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#f0e2d0] sm:text-base">
              {memberName
                ? `Welcome back, ${memberName}. Snap your fridge or pantry, and we will plate matching Grandma Recipe favorites plus private meal ideas from what you already have.`
                : "Snap your fridge or pantry, and we will plate matching Grandma Recipe favorites plus fresh meal ideas from what you already have. Free for everyone right now."}
            </p>
          </div>
          <div className="rounded-2xl border border-[rgba(232,213,168,0.35)] bg-[rgba(0,0,0,0.28)] px-4 py-3 text-left backdrop-blur-sm">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[#e8d5a8]">
              {FRIDGE_MEALS_FREE_FOR_ALL
                ? "Free for everyone"
                : "Included with membership"}
            </p>
            <ul className="mt-2 space-y-1.5 text-sm text-[#f6ebe0]">
              <li>Photo ingredient reading</li>
              <li>Site recipe matches</li>
              <li>Exclusive meal ideas</li>
            </ul>
          </div>
        </div>
      </header>

      <section className="fridge-vip-panel p-4 sm:p-6">
        <div className="mb-4 max-w-2xl">
          <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
            How it works
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
            From fridge photo to supper ideas
          </h2>
          <p className="mt-2 text-sm text-[#6b5b4f]">
            Follow these steps. We read what you already have, match Grandma
            Recipe favorites, and can write a private recipe from a new idea.
          </p>
        </div>
        <ol className="fridge-vip-steps">
          <li className="fridge-vip-step">
            <span className="fridge-vip-step-num" aria-hidden>
              1
            </span>
            <h3 className="mt-3 font-serif text-lg text-[#2a1d14]">
              Take a photo
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6b5b4f]">
              Use your phone camera, laptop webcam, or an uploaded photo of
              your open fridge, pantry, or counter. Clearer light works best.
            </p>
          </li>
          <li className="fridge-vip-step">
            <span className="fridge-vip-step-num" aria-hidden>
              2
            </span>
            <h3 className="mt-3 font-serif text-lg text-[#2a1d14]">
              Reveal my meals
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6b5b4f]">
              Upload the photo and tap Reveal my meals. We list the ingredients
              we can see in the picture.
            </p>
          </li>
          <li className="fridge-vip-step">
            <span className="fridge-vip-step-num" aria-hidden>
              3
            </span>
            <h3 className="mt-3 font-serif text-lg text-[#2a1d14]">
              See recipe matches
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6b5b4f]">
              Get Grandma Recipe dishes that fit your fridge, plus a few fresh
              meal ideas made just for this photo.
            </p>
          </li>
          <li className="fridge-vip-step">
            <span className="fridge-vip-step-num" aria-hidden>
              4
            </span>
            <h3 className="mt-3 font-serif text-lg text-[#2a1d14]">
              Generate an idea
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6b5b4f]">
              Tap Generate on a new idea to get the ingredients and steps now.
              When Grandma Millie makes it public, the link shows in your
              account.
            </p>
          </li>
        </ol>
      </section>

      <div className="fridge-vip-gallery">
        <figure className="fridge-vip-gallery-card">
          <Image
            src={VIP_IMAGES.prep}
            alt="Fresh ingredients laid out on a wooden kitchen counter"
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, 55vw"
          />
          <figcaption>Grandma&apos;s prep counter</figcaption>
        </figure>
        <figure className="fridge-vip-gallery-card">
          <Image
            src={VIP_IMAGES.fridge}
            alt="An open fridge filled with fresh everyday ingredients"
            fill
            className="object-cover object-center"
            sizes="(max-width: 640px) 100vw, 40vw"
          />
          <figcaption>What&apos;s in the fridge</figcaption>
        </figure>
      </div>

      <section className="fridge-vip-panel p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
              Start here
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
              Show us your fridge
            </h2>
          </div>
          {busy ? (
            <p className="fridge-vip-analyzing rounded-full px-3 py-1 text-xs font-semibold text-[#7a1f1f]">
              Reading your ingredients…
            </p>
          ) : null}
        </div>

        <div
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`fridge-vip-drop px-4 py-6 sm:px-6 ${
            dragging ? "is-dragging" : ""
          }`}
        >
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
            <div className="space-y-3">
              <p className="font-serif text-xl text-[#2a1d14]">
                {dragging
                  ? "Release to add your photo"
                  : "Drop a photo, choose one, or use your camera"}
              </p>
              <p className="max-w-md text-sm text-[#6b5b4f]">
                Phone camera or laptop webcam both work. A clear shelf or
                counter shot is best. JPEG, PNG, or WebP. About 4MB max.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="fridge-vip-ghost !py-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose photo
                </button>
                <button
                  type="button"
                  className="fridge-vip-cta !px-3.5 !py-2"
                  onClick={() => {
                    const prefersCapture =
                      typeof window !== "undefined" &&
                      (window.matchMedia("(pointer: coarse)").matches ||
                        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
                    if (prefersCapture) {
                      cameraInputRef.current?.click();
                      return;
                    }
                    setCameraOpen(true);
                  }}
                >
                  Take photo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  className="sr-only"
                  onChange={(e) => {
                    onPickFile(e.target.files?.[0] || null);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    onPickFile(e.target.files?.[0] || null);
                    e.target.value = "";
                  }}
                />
                {file ? (
                  <span className="truncate text-xs font-medium text-[#6b5b4f]">
                    {file.name}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 lg:justify-end">
              <button
                type="button"
                disabled={
                  busy || !file || (!FRIDGE_MEALS_FREE_FOR_ALL && !token)
                }
                onClick={() => void analyze()}
                className="fridge-vip-cta"
              >
                {busy ? "Preparing ideas…" : "Reveal my meals"}
              </button>
              <button
                type="button"
                disabled={busy || (!file && !result)}
                onClick={() => {
                  onPickFile(null);
                  setResult(null);
                  setError(null);
                }}
                className="fridge-vip-ghost"
              >
                Clear
              </button>
            </div>
          </div>

          {previewUrl ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-[rgba(198,161,91,0.3)] bg-[#1f1410]/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Fridge or ingredient preview"
                className="mx-auto max-h-[22rem] w-full object-contain"
              />
            </div>
          ) : (
            <div className="fridge-vip-empty-art mt-5">
              <Image
                src={VIP_IMAGES.fridge}
                alt=""
                fill
                className="object-cover object-center"
                sizes="(max-width: 896px) 100vw, 896px"
              />
              <div className="fridge-vip-empty-art-copy">
                <p className="font-serif text-lg text-[#fff8ee]">
                  Your private tasting starts with one photo
                </p>
                <p className="mt-1 text-sm text-[#f0e2d0]">
                  Open fridge shelves, produce bowls, or a packed pantry all
                  work.
                </p>
              </div>
            </div>
          )}
        </div>

        {error ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </section>

      {result ? (
        <div ref={resultsRef} className="space-y-6 scroll-mt-28">
          <section className="fridge-vip-panel p-4 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
                  Step 2
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
                  What we spotted
                </h2>
              </div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6b5b4f]">
                {result.ingredients.length} ingredient
                {result.ingredients.length === 1 ? "" : "s"}
              </p>
            </div>
            {result.confidenceNotes ? (
              <p className="mt-2 max-w-2xl text-sm text-[#6b5b4f]">
                {result.confidenceNotes}
              </p>
            ) : null}
            {result.ingredients.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {result.ingredients.map((item, index) => (
                  <li
                    key={item}
                    className="fridge-vip-chip"
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-[#6b5b4f]">
                No clear ingredients detected. Try a brighter, closer photo.
              </p>
            )}
          </section>

          <section className="fridge-vip-panel p-4 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
                  From Grandma&apos;s kitchen
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
                  Recipes waiting for you
                </h2>
              </div>
              {typeof result.catalogSize === "number" ? (
                <p className="text-xs text-[#6b5b4f]">
                  Matched from {result.catalogSize} recipes
                </p>
              ) : null}
            </div>
            <MatchList matches={result.siteMatches} />
          </section>

          <section className="fridge-vip-panel p-4 sm:p-6">
            <div>
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
                {FRIDGE_MEALS_FREE_FOR_ALL ? "Fresh ideas" : "Member-only ideas"}
              </p>
              <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
                Fresh plates from your fridge
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#6b5b4f]">
                Homestyle ideas composed for this photo. They may not be on the
                site yet.
              </p>
            </div>
            <IdeaList
              ideas={result.inventedIdeas}
              generateBusy={generateBusy}
              onGenerate={(idea) => void generateIdea(idea)}
            />
          </section>
        </div>
      ) : null}

      {activeIdea ? (
        <GenerateIdeaModal
          idea={activeIdea}
          busy={generateBusy}
          step={generateStep}
          error={generateError}
          recipe={generatedRecipe}
          needsSignIn={!token}
          onClose={closeGenerateModal}
        />
      ) : null}

      {cameraOpen ? (
        <CameraCaptureModal
          onClose={() => setCameraOpen(false)}
          onCapture={(next) => {
            onPickFile(next);
            setCameraOpen(false);
          }}
          onFallback={() => {
            setCameraOpen(false);
            cameraInputRef.current?.click();
          }}
        />
      ) : null}
    </div>
  );
}

function CameraCaptureModal({
  onClose,
  onCapture,
  onFallback,
}: {
  onClose: () => void;
  onCapture: (file: File) => void;
  onFallback: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("This browser cannot open the camera here.");
        setStarting(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStarting(false);
      } catch {
        setCameraError(
          "Could not open the camera. Check browser permission, or use Take photo on your phone.",
        );
        setStarting(false);
      }
    }

    void startCamera();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [onClose]);

  async function snapPhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth < 2) {
      setCameraError("Camera is still starting. Try again in a moment.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not capture this frame.");
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) {
      setCameraError("Could not save the photo.");
      return;
    }
    onCapture(
      new File([blob], `fridge-camera-${Date.now()}.jpg`, {
        type: "image/jpeg",
      }),
    );
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Take a fridge photo"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[rgba(198,161,91,0.35)] bg-[#fffdf9] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(198,161,91,0.25)] px-5 py-4">
          <div>
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
              Camera
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#7a1f1f]">
              Take a fridge photo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#c6a15b] bg-white px-4 py-2 text-sm font-bold text-[#7a1f1f]"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="overflow-hidden rounded-xl border border-[rgba(198,161,91,0.3)] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {starting ? (
            <p className="text-sm text-[#6b5b4f]">Starting camera…</p>
          ) : null}
          {cameraError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {cameraError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(cameraError) || starting}
              onClick={() => void snapPhoto()}
              className="fridge-vip-cta disabled:opacity-50"
            >
              Snap photo
            </button>
            <button
              type="button"
              onClick={onFallback}
              className="fridge-vip-ghost"
            >
              Use phone camera instead
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function MatchList({ matches }: { matches: FridgeSiteMatch[] }) {
  if (!matches.length) {
    return (
      <p className="mt-4 text-sm text-[#6b5b4f]">
        No strong site matches yet. Your exclusive ideas below may still help.
      </p>
    );
  }
  return (
    <ul className="mt-5 grid gap-3">
      {matches.map((match, index) => (
        <li
          key={`${match.slug}-${match.title}`}
          className="fridge-vip-card"
          style={{ animationDelay: `${index * 70}ms` }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="fridge-vip-card-index" aria-hidden>
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-serif text-xl text-[#2a1d14]">
                  {match.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#6b5b4f]">
                  {match.reason}
                </p>
                {match.matchedIngredients.length > 0 ? (
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-[#c6a15b]">
                    Uses {match.matchedIngredients.join(" · ")}
                  </p>
                ) : null}
              </div>
            </div>
            <Link
              href={`/${match.slug}/`}
              className="shrink-0 rounded-full border border-[rgba(198,161,91,0.45)] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#7a1f1f] transition hover:border-[#c6a15b] hover:bg-[#fff8ee]"
            >
              Open recipe
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

function IdeaList({
  ideas,
  generateBusy,
  onGenerate,
}: {
  ideas: FridgeInventedIdea[];
  generateBusy: boolean;
  onGenerate: (idea: FridgeInventedIdea) => void;
}) {
  if (!ideas.length) {
    return (
      <p className="mt-4 text-sm text-[#6b5b4f]">No private ideas returned.</p>
    );
  }
  return (
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
      {ideas.map((idea, index) => (
        <li
          key={idea.title}
          className="fridge-vip-card fridge-vip-idea"
          style={{ animationDelay: `${index * 80}ms` }}
        >
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-[#c6a15b]">
            Idea {index + 1}
          </p>
          <h3 className="mt-2 font-serif text-xl text-[#2a1d14]">
            {idea.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#6b5b4f]">
            {idea.whyItFits}
          </p>
          {idea.missingOptionalIngredients.length > 0 ? (
            <p className="mt-3 border-t border-[rgba(198,161,91,0.2)] pt-3 text-xs text-[#6b5b4f]">
              Optional extras: {idea.missingOptionalIngredients.join(", ")}
            </p>
          ) : null}
          <button
            type="button"
            disabled={generateBusy}
            onClick={() => onGenerate(idea)}
            className="fridge-vip-cta mt-4 !px-3.5 !py-2 text-sm disabled:opacity-50"
          >
            {generateBusy ? "Working…" : "Generate this recipe"}
          </button>
        </li>
      ))}
    </ul>
  );
}

function GenerateIdeaModal({
  idea,
  busy,
  step,
  error,
  recipe,
  needsSignIn,
  onClose,
}: {
  idea: FridgeInventedIdea;
  busy: boolean;
  step: string | null;
  error: string | null;
  recipe: GeneratedFridgeRecipe | null;
  needsSignIn?: boolean;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Generate ${idea.title}`}
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="flex max-h-[min(92vh,56rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[rgba(198,161,91,0.35)] bg-[#fffdf9] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[rgba(198,161,91,0.25)] bg-[#fffdf9] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#c6a15b]">
              Grandma Millie&apos;s kitchen
            </p>
            <h2 className="mt-1 break-words font-serif text-2xl leading-tight text-[#7a1f1f] sm:text-3xl">
              {recipe?.title || idea.title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="shrink-0 rounded-full border border-[#c6a15b] bg-white px-4 py-2 text-sm font-bold text-[#7a1f1f] shadow-sm transition hover:bg-[#fff8ee] disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {busy || (step && !recipe) ? (
            <div className="space-y-3">
              <div className="h-2 overflow-hidden rounded-full bg-[#f0e6da]">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-[#c6a15b] to-[#7a1f1f] transition-all duration-500 ${
                    busy ? "animate-pulse" : ""
                  }`}
                  style={{
                    width: busy ? "68%" : "28%",
                  }}
                />
              </div>
              <p className="text-sm font-medium text-[#6b5b4f]">
                {step || "Preparing…"}
              </p>
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 space-y-3 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800">
              <p>{error}</p>
              {needsSignIn ? (
                <div className="flex flex-wrap gap-2">
                  <Link href="/account/signup/" className="fridge-vip-cta !py-2">
                    Create free account
                  </Link>
                  <Link href="/account/login/" className="fridge-vip-ghost !py-2">
                    Sign in
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {recipe ? (
            <div className="space-y-5">
              <p className="rounded-xl border border-[rgba(198,161,91,0.35)] bg-[#fff8ee] px-3 py-3 text-sm leading-relaxed text-[#6b5b4f]">
                {recipe.status === "published" ? (
                  <>
                    Grandma Millie&apos;s kitchen has this recipe ready for you.
                    Open it below anytime.
                  </>
                ) : (
                  <>
                    Grandma Millie&apos;s kitchen loves this idea. We&apos;ll make
                    your recipe public soon, and when it&apos;s ready you&apos;ll
                    find the link in your{" "}
                    <Link
                      href="/account/"
                      className="font-semibold text-[#7a1f1f] underline-offset-2 hover:underline"
                    >
                      account
                    </Link>
                    .
                  </>
                )}
              </p>

              {recipe.excerpt ? (
                <p className="text-sm leading-relaxed text-[#6b5b4f]">
                  {recipe.excerpt}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide text-[#c6a15b]">
                {recipe.prepTime ? <span>Prep {recipe.prepTime}</span> : null}
                {recipe.cookTime ? <span>Cook {recipe.cookTime}</span> : null}
                {recipe.totalTime ? <span>Total {recipe.totalTime}</span> : null}
                {recipe.servings ? <span>Serves {recipe.servings}</span> : null}
              </div>

              <section>
                <h3 className="font-serif text-xl text-[#2a1d14]">
                  Ingredients
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#3d2b1f]">
                  {recipe.ingredients.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="font-serif text-xl text-[#2a1d14]">Steps</h3>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-[#3d2b1f]">
                  {recipe.instructions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              </section>

              {recipe.status === "published" && recipe.slug ? (
                <Link
                  href={`/${recipe.slug}/`}
                  className="fridge-vip-cta inline-flex"
                >
                  Open published recipe
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-[rgba(198,161,91,0.25)] bg-[#fffdf9] px-5 py-3 sm:px-7">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="w-full rounded-full border border-[#c6a15b] bg-white px-4 py-2.5 text-sm font-bold text-[#7a1f1f] shadow-sm transition hover:bg-[#fff8ee] disabled:opacity-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

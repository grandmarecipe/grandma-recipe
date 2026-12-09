"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { useAdminAuth } from "./AdminProviders";
import type {
  FridgeInventedIdea,
  FridgeMealsResult,
  FridgeSiteMatch,
} from "@/lib/fridge-meals";

type AnalyzeResponse = FridgeMealsResult & {
  error?: string;
  catalogSize?: number;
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

export function FridgeMealsPanel() {
  const { token } = useAdminAuth();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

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
    if (!token) {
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
      const res = await fetch("/api/admin/fridge-meals/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#8b1a1a]">Fridge meals</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#6b5b4f]">
          DEV prototype only. Upload a fridge or ingredient photo. AI lists what
          it sees, then suggests both matching Grandma Recipe articles and new
          meal ideas. Nothing is published to production from this page.
        </p>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          Local / development only — not available on production.
        </p>
      </div>

      <section className="space-y-4 rounded-2xl border border-[#e5d8c8] bg-white p-4">
        <div
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`rounded-xl border-2 border-dashed px-4 py-6 transition-colors ${
            dragging
              ? "border-[#5a822b] bg-[#eef6e6]"
              : "border-[#d4a574] bg-[#fffdf9]"
          }`}
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="space-y-2 text-sm">
              <p className="font-semibold text-[#2c241b]">
                {dragging
                  ? "Drop the photo here"
                  : "Drag and drop a fridge photo here"}
              </p>
              <p className="text-xs text-[#6b5b4f]">
                Or choose a file / use your camera. JPEG, PNG, or WebP. Max ~4MB.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                capture="environment"
                className="block w-full text-sm text-[#2c241b] file:mr-3 file:rounded-full file:border-0 file:bg-[#f0e6da] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-[#8b1a1a]"
                onChange={(e) => onPickFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                disabled={busy || !file || !token}
                onClick={() => void analyze()}
                className="rounded-full bg-[#5a822b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Analyzing…" : "Analyze fridge"}
              </button>
              <button
                type="button"
                disabled={busy || (!file && !result)}
                onClick={() => {
                  onPickFile(null);
                  setResult(null);
                  setError(null);
                }}
                className="rounded-full border border-[#d4a574] px-4 py-2 text-sm font-semibold text-[#b8860b] disabled:opacity-50"
              >
                Clear
              </button>
            </div>
          </div>

          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Fridge or ingredient preview"
              className="mt-4 max-h-80 w-full rounded-xl border border-[#e5d8c8] object-contain bg-white"
            />
          ) : (
            <p className="mt-4 text-center text-sm text-[#6b5b4f]">
              Drop a fridge shelf photo or ingredient pile onto this box.
            </p>
          )}
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </section>

      {result ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#e5d8c8] bg-white p-4">
            <h2 className="font-serif text-xl text-[#8b1a1a]">
              Detected ingredients
            </h2>
            {result.confidenceNotes ? (
              <p className="mt-1 text-sm text-[#6b5b4f]">
                {result.confidenceNotes}
              </p>
            ) : null}
            {result.ingredients.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {result.ingredients.map((item) => (
                  <li
                    key={item}
                    className="rounded-full bg-[#f0e6da] px-3 py-1 text-sm text-[#2c241b]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[#6b5b4f]">
                No clear ingredients detected. Try a brighter, closer photo.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[#e5d8c8] bg-white p-4">
            <h2 className="font-serif text-xl text-[#8b1a1a]">
              Recipes on our site
            </h2>
            <p className="mt-1 text-sm text-[#6b5b4f]">
              Matches from existing Grandma Recipe articles
              {typeof result.catalogSize === "number"
                ? ` (scanned ${result.catalogSize} recipes)`
                : ""}
              .
            </p>
            <MatchList matches={result.siteMatches} />
          </section>

          <section className="rounded-2xl border border-[#e5d8c8] bg-white p-4">
            <h2 className="font-serif text-xl text-[#8b1a1a]">New meal ideas</h2>
            <p className="mt-1 text-sm text-[#6b5b4f]">
              Invented suggestions that may not be on the site yet.
            </p>
            <IdeaList ideas={result.inventedIdeas} />
          </section>
        </div>
      ) : null}
    </div>
  );
}

function MatchList({ matches }: { matches: FridgeSiteMatch[] }) {
  if (!matches.length) {
    return (
      <p className="mt-3 text-sm text-[#6b5b4f]">
        No strong site matches yet. New meal ideas below may still help.
      </p>
    );
  }
  return (
    <ul className="mt-3 space-y-3">
      {matches.map((match) => (
        <li
          key={`${match.slug}-${match.title}`}
          className="rounded-xl border border-[#f0e6da] bg-[#fffdf9] px-3 py-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-[#2c241b]">{match.title}</div>
              <div className="text-xs text-[#6b5b4f]">/{match.slug}/</div>
            </div>
            {match.id ? (
              <Link
                href={`/admin/articles/${match.id}/`}
                className="text-sm font-semibold text-[#8b1a1a]"
              >
                Edit →
              </Link>
            ) : (
              <Link
                href={`/${match.slug}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-[#5a822b]"
              >
                View →
              </Link>
            )}
          </div>
          <p className="mt-2 text-sm text-[#6b5b4f]">{match.reason}</p>
          {match.matchedIngredients.length > 0 ? (
            <p className="mt-1 text-xs text-[#6b5b4f]">
              Uses: {match.matchedIngredients.join(", ")}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function IdeaList({ ideas }: { ideas: FridgeInventedIdea[] }) {
  if (!ideas.length) {
    return (
      <p className="mt-3 text-sm text-[#6b5b4f]">No invented ideas returned.</p>
    );
  }
  return (
    <ul className="mt-3 space-y-3">
      {ideas.map((idea) => (
        <li
          key={idea.title}
          className="rounded-xl border border-[#f0e6da] bg-[#fffdf9] px-3 py-3"
        >
          <div className="font-semibold text-[#2c241b]">{idea.title}</div>
          <p className="mt-2 text-sm text-[#6b5b4f]">{idea.whyItFits}</p>
          {idea.missingOptionalIngredients.length > 0 ? (
            <p className="mt-1 text-xs text-[#6b5b4f]">
              Optional extras: {idea.missingOptionalIngredients.join(", ")}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

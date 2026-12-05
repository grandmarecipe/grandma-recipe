"use client";

import { Fragment, useEffect, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AmazonClickHistory } from "@/components/admin/AmazonClickHistory";
import { AMAZON_STATS_TIME_ZONE } from "@/lib/amazon-click-time";

const number = new Intl.NumberFormat("en-US");
const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: AMAZON_STATS_TIME_ZONE, dateStyle: "medium", timeStyle: "short",
});
const calendarDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: AMAZON_STATS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
});
const buttonClass = "rounded-full border border-[#b89b79] px-4 py-2 text-sm font-semibold text-[#8b1a1a] disabled:opacity-60";

function ProductPages({ token, productId }: { token: string; productId: string }) {
  const { results, status, loadMore } = usePaginatedQuery(api.amazonClicks.pages,
    { token, productId }, { initialNumItems: 20 });
  return (
    <div className="space-y-3 px-4 py-4 sm:px-6">
      <h3 className="text-sm font-semibold">Clicks by recipe or page</h3>
      {status === "LoadingFirstPage" ? <p role="status" className="text-sm">Loading pages…</p> : (
        <ul className="divide-y divide-[#e5d8c8]">
          {results.map(row => <li key={row.path} className="flex items-center justify-between gap-3 py-2 text-sm">
            <a href={`${row.path}#${productId}`} target="_blank" rel="noopener noreferrer"
              className="min-w-0 break-words font-medium text-[#8b1a1a] underline underline-offset-4">{row.path}</a>
            <span className="shrink-0 tabular-nums">{number.format(row.clicks)} clicks</span>
          </li>)}
        </ul>
      )}
      {status === "CanLoadMore" || status === "LoadingMore" ? <button type="button"
        className={buttonClass} disabled={status === "LoadingMore"} onClick={() => loadMore(20)}>
        {status === "LoadingMore" ? "Loading…" : "More pages"}
      </button> : null}
    </div>
  );
}

export default function AmazonStatsPage() {
  const { token } = useAdminAuth();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [day, setDay] = useState(() => calendarDay.format(new Date()));
  useEffect(() => {
    const refreshDay = () => setDay(calendarDay.format(new Date()));
    const timer = window.setInterval(refreshDay, 60_000);
    window.addEventListener("focus", refreshDay);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refreshDay); };
  }, []);
  const summary = useQuery(api.amazonClicks.summary, token ? { token, day } : "skip");
  const { results, status, loadMore } = usePaginatedQuery(api.amazonClicks.products,
    token ? { token } : "skip", { initialNumItems: 40 });
  const cards = [
    ["Total clicks", summary?.total], ["Today", summary?.today],
    ["Last 7 days", summary?.last7Days], ["Products clicked", summary?.products],
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#8b1a1a]">Amazon click stats</h1>
        <p className="mt-2 text-sm text-[#6b5b4f]">See which kitchen picks visitors open on Amazon. Counts update live.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value]) => <div key={label} className="rounded-2xl border border-[#d4bda2] bg-[#fffdf9] p-5">
          <p className="text-sm font-medium text-[#6b5b4f]">{label}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{value === undefined ? "—" : number.format(value)}</p>
        </div>)}
      </div>
      <div className="rounded-2xl border border-[#d4bda2] bg-[#fffdf9] p-4 text-sm leading-relaxed text-[#6b5b4f]">
        Anonymous visitor clicks are counted without cookies, including when the cookie banner is unanswered or rejected. Admin clicks are excluded. These are outbound clicks, not orders or earnings.
        {summary?.firstClickAt ? ` Tracking since ${date.format(summary.firstClickAt)}.` : " Counts begin with new clicks after this tracker is enabled; earlier clicks are not imported."}
        <span className="mt-1 block">Dates use Casablanca time. Today and the last 7 days apply to the summary cards; product totals below are all time.</span>
      </div>
      {token ? <AmazonClickHistory token={token} /> : null}
      <section aria-labelledby="product-stats-heading" className="overflow-hidden rounded-2xl border border-[#d4bda2] bg-white">
        <div className="border-b border-[#e5d8c8] px-4 py-4 sm:px-6">
          <h2 id="product-stats-heading" className="font-serif text-xl text-[#8b1a1a]">Most-clicked products</h2>
          <p className="mt-1 text-sm text-[#6b5b4f]">Select a product to see which recipes sent the clicks.</p>
        </div>
        {status === "LoadingFirstPage" ? <p role="status" className="p-6 text-sm text-[#6b5b4f]">Loading click stats…</p>
          : results.length === 0 ? <p className="p-8 text-center text-[#6b5b4f]">No visitor clicks yet. Products will appear here after their first click.</p>
          : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b border-[#e5d8c8] bg-[#fffdf9] text-[#6b5b4f]"><tr>
              <th className="px-4 py-3 font-semibold sm:px-6">Product</th>
              <th className="px-4 py-3 text-right font-semibold">Clicks</th>
              <th className="hidden px-4 py-3 font-semibold sm:table-cell">Last clicked</th>
            </tr></thead>
            <tbody>{results.map(row => <Fragment key={row.productId}>
              <tr className="border-b border-[#e5d8c8]">
                <td className="px-4 py-4 sm:px-6"><button type="button"
                  aria-expanded={expanded === row.productId} aria-controls={`pages-${row.productId}`}
                  onClick={() => setExpanded(expanded === row.productId ? null : row.productId)}
                  className="text-left font-semibold text-[#8b1a1a] underline decoration-[#b89b79] underline-offset-4">
                  {row.title}<span className="ml-2 inline-block" aria-hidden="true">{expanded === row.productId ? "−" : "+"}</span>
                </button></td>
                <td className="px-4 py-4 text-right font-semibold tabular-nums">{number.format(row.clicks)}</td>
                <td className="hidden whitespace-nowrap px-4 py-4 text-[#6b5b4f] sm:table-cell">{date.format(row.lastClickAt)}</td>
              </tr>
              <tr id={`pages-${row.productId}`} hidden={expanded !== row.productId} className="border-b border-[#e5d8c8] bg-[#fffaf1]">
                <td colSpan={3}>{expanded === row.productId && token ? <ProductPages token={token} productId={row.productId} /> : null}</td>
              </tr>
            </Fragment>)}</tbody>
          </table></div>}
      </section>
      {status === "CanLoadMore" || status === "LoadingMore" ? <button type="button"
        className={buttonClass} disabled={status === "LoadingMore"} onClick={() => loadMore(40)}>
        {status === "LoadingMore" ? "Loading…" : "More products"}
      </button> : null}
    </div>
  );
}

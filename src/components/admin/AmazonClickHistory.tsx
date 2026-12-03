"use client";

import { Fragment, useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { AMAZON_STATS_TIME_ZONE } from "@/lib/amazon-click-time";

const dayLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: AMAZON_STATS_TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const timeLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: AMAZON_STATS_TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

export function AmazonClickHistory({ token }: { token: string }) {
  const [day, setDay] = useState("");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const { results, status, loadMore } = usePaginatedQuery(api.amazonClicks.history,
    { token, day: day || undefined, order }, { initialNumItems: 40 });

  return (
    <section aria-labelledby="click-history-heading" className="overflow-hidden rounded-2xl border border-[#d4bda2] bg-white">
      <div className="space-y-4 border-b border-[#e5d8c8] px-4 py-4 sm:px-6">
        <div>
          <h2 id="click-history-heading" className="font-serif text-xl text-[#8b1a1a]">Click history</h2>
          <p className="mt-1 text-sm text-[#6b5b4f]">Each new click, grouped by date. Times use Casablanca time.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="click-history-date" className="mb-1 block text-sm font-medium text-[#6b5b4f]">Filter by date</label>
            <input id="click-history-date" type="date" value={day} onChange={event => setDay(event.target.value)}
              className="rounded-lg border border-[#b89b79] bg-[#fffdf9] px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="click-history-order" className="mb-1 block text-sm font-medium text-[#6b5b4f]">Order</label>
            <select id="click-history-order" value={order} onChange={event => setOrder(event.target.value as "desc" | "asc")}
              className="rounded-lg border border-[#b89b79] bg-[#fffdf9] px-3 py-2 text-sm">
              <option value="desc">Newest first</option><option value="asc">Oldest first</option>
            </select>
          </div>
          {day ? <button type="button" onClick={() => setDay("")}
            className="rounded-full border border-[#b89b79] px-4 py-2 text-sm font-semibold text-[#8b1a1a]">All dates</button> : null}
        </div>
        <p className="text-xs leading-relaxed text-[#6b5b4f]">The date filter applies to this history. Individual click history starts with this update; earlier clicks remain in the totals.</p>
      </div>
      {status === "LoadingFirstPage" ? <p role="status" className="p-6 text-sm text-[#6b5b4f]">Loading click history…</p>
        : results.length === 0 ? <p className="p-8 text-center text-sm text-[#6b5b4f]">{day ? "No clicks on this date." : "New visitor clicks will appear here with their date and time."}</p>
        : <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b border-[#e5d8c8] text-[#6b5b4f]"><tr>
            <th className="w-24 px-3 py-3 font-semibold sm:w-32 sm:px-6">Time</th>
            <th className="px-3 py-3 font-semibold sm:px-6">Product</th>
            <th className="w-[32%] px-3 py-3 font-semibold sm:px-6">Recipe or page</th>
          </tr></thead>
          <tbody>{results.map((click, index) => <Fragment key={click.id}>
            {index === 0 || click.day !== results[index - 1].day ? <tr className="border-y border-[#e5d8c8] bg-[#fffaf1]">
              <th colSpan={3} scope="rowgroup" className="px-3 py-3 font-semibold text-[#6b5b4f] sm:px-6">
                {dayLabel.format(new Date(`${click.day}T12:00:00Z`))}
              </th>
            </tr> : null}
            <tr className="border-b border-[#e5d8c8] last:border-0">
              <td className="px-3 py-4 align-top tabular-nums sm:px-6"><time dateTime={new Date(click.clickedAt).toISOString()}>{timeLabel.format(click.clickedAt)}</time></td>
              <td className="break-words px-3 py-4 align-top font-medium sm:px-6">{click.productTitle}</td>
              <td className="px-3 py-4 align-top sm:px-6"><a href={`${click.path}#${click.productId}`} target="_blank" rel="noopener noreferrer"
                className="break-words text-[#8b1a1a] underline underline-offset-4">{click.path.replace(/^\//, "").replace(/\/$/, "").replace(/-/g, " ")}</a></td>
            </tr>
          </Fragment>)}</tbody>
        </table>}
      {status === "CanLoadMore" || status === "LoadingMore" ? <div className="border-t border-[#e5d8c8] p-4 sm:px-6"><button type="button"
        disabled={status === "LoadingMore"} onClick={() => loadMore(40)}
        className="rounded-full border border-[#b89b79] px-4 py-2 text-sm font-semibold text-[#8b1a1a] disabled:opacity-60">
        {status === "LoadingMore" ? "Loading…" : "More clicks"}
      </button></div> : null}
    </section>
  );
}

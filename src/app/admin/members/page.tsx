"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { FRIDGE_MEALS_FREE_FOR_ALL } from "@/lib/fridge-access";

type Status = "none" | "active" | "canceled";

function isNewSignup(createdAt: string) {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return false;
  return Date.now() - created < 7 * 24 * 60 * 60 * 1000;
}

export default function AdminMembersPage() {
  const { token } = useAdminAuth();
  const members = useQuery(
    api.memberAuth.listForAdmin,
    token ? { token } : "skip",
  );
  const setStatus = useMutation(api.memberAuth.setSubscriptionStatus);

  async function updateStatus(memberId: Id<"members">, subscriptionStatus: Status) {
    if (!token) return;
    await setStatus({ token, memberId, subscriptionStatus });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#8b1a1a]">Members</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#6b5b4f]">
          Every public signup from{" "}
          <code className="rounded bg-[#f0e6da] px-1.5 py-0.5 text-xs">
            /account/signup/
          </code>{" "}
          shows up here.
          {FRIDGE_MEALS_FREE_FOR_ALL
            ? " Membership is free for now, so new users already have Kitchen, Fridge meals, and Save access. You can still Activate / Cancel for later paid mode."
            : " New signups start with membership off. Toggle Activate to unlock Kitchen, Fridge meals, and saved recipes."}
        </p>
        {members && members.length > 0 ? (
          <p className="mt-3 text-sm font-semibold text-[#2c241b]">
            {members.length} member{members.length === 1 ? "" : "s"}
            {members.filter((row) => isNewSignup(row.createdAt)).length > 0
              ? ` · ${members.filter((row) => isNewSignup(row.createdAt)).length} new this week`
              : ""}
          </p>
        ) : null}
      </div>

      {!token ? (
        <p className="text-sm text-[#6b5b4f]">Sign in required.</p>
      ) : members === undefined ? (
        <p className="text-sm text-[#6b5b4f]">Loading members…</p>
      ) : members.length === 0 ? (
        <p className="rounded-2xl border border-[#e5d8c8] bg-white p-4 text-sm text-[#6b5b4f]">
          No member accounts yet. They appear here as soon as someone signs up at{" "}
          <code>/account/signup/</code>.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#e5d8c8] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[#e5d8c8] bg-[#fffdf9] text-xs uppercase tracking-wide text-[#6b5b4f]">
              <tr>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((row) => {
                const isNew = isNewSignup(row.createdAt);
                return (
                  <tr
                    key={row.id}
                    className={`border-b border-[#f0e6da] last:border-0 ${
                      isNew ? "bg-[#fff8ee]/70" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-[#2c241b]">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {row.email}
                        {isNew ? (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide !text-white">
                            New
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#6b5b4f]">
                      {row.name || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          row.subscriptionStatus === "active"
                            ? "bg-[#eef6e6] text-[#3d6b1f]"
                            : row.subscriptionStatus === "canceled"
                              ? "bg-[#f8ebe0] text-[#9a5b1a]"
                              : "bg-[#f0e6da] text-[#6b5b4f]"
                        }`}
                      >
                        {row.subscriptionStatus}
                      </span>
                      {FRIDGE_MEALS_FREE_FOR_ALL ? (
                        <span className="mt-1 block text-[0.65rem] font-medium text-[#5a822b]">
                          Access open (free period)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[#6b5b4f]">
                      {row.createdAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {row.subscriptionStatus !== "active" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateStatus(row.id, "active")
                            }
                            className="rounded-full bg-[#5a822b] px-3 py-1 text-xs font-semibold text-white"
                          >
                            Activate
                          </button>
                        ) : null}
                        {row.subscriptionStatus === "active" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateStatus(row.id, "canceled")
                            }
                            className="rounded-full border border-[#d4a574] px-3 py-1 text-xs font-semibold text-[#b8860b]"
                          >
                            Cancel
                          </button>
                        ) : null}
                        {row.subscriptionStatus !== "none" ? (
                          <button
                            type="button"
                            onClick={() => void updateStatus(row.id, "none")}
                            className="rounded-full border border-[#e5d8c8] px-3 py-1 text-xs font-semibold text-[#6b5b4f]"
                          >
                            Reset
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

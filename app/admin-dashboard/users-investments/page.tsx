"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  Briefcase,
  Search,
  Zap,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import AdminHeader from "@/components/ui/admin-header";
import AdminSidebar from "@/components/ui/admin-sidebar";
import AdminNav from "@/components/ui/admin-nav";

const getStatusClasses = (status: string) => {
  switch (status) {
    case "Active":
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    case "Completed":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
    case "Paused":
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  }
};

const fmtMoney = (n: number) =>
  `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString() : "—";

export default function AdminUsersInvestmentsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [investments, setInvestments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [accruingAll, setAccruingAll] = useState(false);
  const [accruingId, setAccruingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadInvestments = useCallback(async () => {
    setError(null);
    try {
      setLoading(true);
      const res = await fetch("/api/admin/investments", { cache: "no-store" });
      if (!res.ok) {
        const msg = await res.json().catch(() => ({}));
        setError(msg?.error || `Failed to load investments (${res.status})`);
        setInvestments([]);
        return;
      }
      const data = await res.json();
      setInvestments(Array.isArray(data?.investments) ? data.investments : []);
    } catch (e: any) {
      setError(e?.message || "Unable to load investments");
      setInvestments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvestments();
  }, [loadInvestments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investments.filter((inv) => {
      const statusMatch = statusFilter === "All" || inv.status === statusFilter;
      if (!statusMatch) return false;
      if (!q) return true;
      return (
        (inv.userName || "").toLowerCase().includes(q) ||
        (inv.userEmail || "").toLowerCase().includes(q) ||
        (inv.planName || "").toLowerCase().includes(q)
      );
    });
  }, [investments, search, statusFilter]);

  const summary = useMemo(() => {
    const active = investments.filter((i) => i.status === "Active");
    const pendingDays = active.reduce((s, i) => s + (Number(i.missedDays) || 0), 0);
    const pendingAmount = active.reduce((s, i) => s + (Number(i.nextAccrualAmount) || 0), 0);
    return {
      total: investments.length,
      active: active.length,
      pendingDays,
      pendingAmount,
      totalInvested: investments.reduce((s, i) => s + (Number(i.amount) || 0), 0),
    };
  }, [investments]);

  const statuses = useMemo(
    () => ["All", ...Array.from(new Set(investments.map((i) => i.status).filter(Boolean)))],
    [investments]
  );

  const accrueOne = async (investmentId: string) => {
    setAccruingId(investmentId);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/investments/accrue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ investmentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data?.error || "Failed to accrue investment");
      } else {
        const r = data.results?.[0];
        setNotice(
          r && (r.days ?? 0) > 0
            ? `Credited ${r.days} day(s) — ${fmtMoney(r.amount)} added.`
            : "Nothing due for this investment yet."
        );
      }
    } catch (e: any) {
      setNotice(e?.message || "Request failed");
    } finally {
      setAccruingId(null);
      await loadInvestments();
    }
  };

  const accrueAll = async () => {
    const due = investments.filter(
      (i) => i.status === "Active" && (Number(i.missedDays) || 0) > 0
    );
    if (due.length === 0) {
      setNotice("No investments have missed days to accrue.");
      return;
    }
    if (
      !window.confirm(
        `Credit missed ROI for ${due.length} active investment(s)? This will add ~${fmtMoney(
          summary.pendingAmount
        )} across all users.`
      )
    )
      return;

    setAccruingAll(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/investments/accrue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data?.error || "Failed to run accrual");
      } else {
        setNotice(
          `Done — credited ${data.processed ?? 0} investment(s), total ${fmtMoney(data.totalCredited ?? 0)}.`
        );
      }
    } catch (e: any) {
      setNotice(e?.message || "Request failed");
    } finally {
      setAccruingAll(false);
      await loadInvestments();
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-950 font-inter">
      <AdminSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminHeader setSidebarOpen={setSidebarOpen} />

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8 pb-20 md:pb-8 mb-[50px] md:mb-0">
          {/* Header */}
          <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                Users Investments 💼
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                All investments and manual ROI accrual (use when the cron job misses a run).
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={loadInvestments}
                disabled={loading}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={accrueAll}
                disabled={accruingAll || loading}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-[#72a210] text-white hover:bg-[#507800] transition flex items-center gap-2 disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                {accruingAll ? "Running..." : "Accrue All Missed Days"}
              </button>
            </div>
          </div>

          {notice && (
            <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-700 dark:text-blue-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {notice}
            </div>
          )}
          {error && (
            <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Investments</p>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
                {summary.total}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Active</p>
              <h2 className="text-2xl font-semibold text-green-600 dark:text-green-400">
                {summary.active}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Invested</p>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
                {fmtMoney(summary.totalInvested)}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Missed Days</p>
              <h2 className="text-2xl font-semibold text-yellow-600 dark:text-yellow-400">
                {summary.pendingDays}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Pending ROI</p>
              <h2 className="text-2xl font-semibold text-[#72a210] dark:text-[#a3d93a]">
                {fmtMoney(summary.pendingAmount)}
              </h2>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by investor, email or plan..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#72a210]/40"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-[#72a210]/40"
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All Statuses" : s}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6 overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                All Investments
              </h2>
              <Briefcase className="w-6 h-6 text-[#72a210]" />
            </div>

            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-gray-500 dark:text-gray-400">
                  <th className="pb-3 pr-4 font-semibold">Investor</th>
                  <th className="pb-3 pr-4 font-semibold">Plan</th>
                  <th className="pb-3 pr-4 font-semibold">Amount</th>
                  <th className="pb-3 pr-4 font-semibold">Rate / Day</th>
                  <th className="pb-3 pr-4 font-semibold">Progress</th>
                  <th className="pb-3 pr-4 font-semibold">Earnings</th>
                  <th className="pb-3 pr-4 font-semibold">Last Accrual</th>
                  <th className="pb-3 pr-4 font-semibold">Due</th>
                  <th className="pb-3 pr-4 font-semibold">Status</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      Loading investments...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      No investments found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((inv) => {
                    const pct = inv.durationDays
                      ? Math.min(100, Math.round(((Number(inv.daysAccrued) || 0) / Number(inv.durationDays)) * 100))
                      : 0;
                    const due = Number(inv.missedDays) || 0;
                    const isAccruing = accruingId === inv._id;
                    const canAccrue = inv.status === "Active";

                    return (
                      <tr
                        key={inv._id}
                        className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="py-3 pr-4">
                          <div className="font-medium text-gray-900 dark:text-gray-100">
                            {inv.userName || "—"}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {inv.userEmail}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-gray-600 dark:text-gray-300">
                          {inv.planName || "N/A"}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">
                          {fmtMoney(inv.amount)}
                        </td>
                        <td className="py-3 pr-4 text-gray-600 dark:text-gray-300">
                          {((Number(inv.dailyPercent) || 0) * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-gray-600 dark:text-gray-300 whitespace-nowrap">
                            {Number(inv.daysAccrued) || 0}/{Number(inv.durationDays) || 0} days
                          </div>
                          <div className="w-24 h-1.5 mt-1 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                            <div
                              className="h-full bg-[#72a210] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-medium text-gray-900 dark:text-gray-100">
                          {fmtMoney(inv.earnings)}
                        </td>
                        <td className="py-3 pr-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {fmtDate(inv.lastAccruedAt)}
                        </td>
                        <td className="py-3 pr-4">
                          {due > 0 ? (
                            <div className="flex items-center gap-1.5 text-yellow-600 dark:text-yellow-400 whitespace-nowrap">
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {due} day{due > 1 ? "s" : ""} · {fmtMoney(inv.nextAccrualAmount)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-gray-400 dark:text-gray-500">—</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full ${getStatusClasses(
                              inv.status
                            )}`}
                          >
                            {inv.status || "Unknown"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => accrueOne(inv._id)}
                            disabled={!canAccrue || isAccruing || accruingAll}
                            title={
                              canAccrue
                                ? due > 0
                                  ? `Credit ${due} missed day(s) — ${fmtMoney(inv.nextAccrualAmount)}`
                                  : "Nothing due yet"
                                : "Only active investments can accrue"
                            }
                            className="px-3 py-1.5 bg-[#72a210] text-white rounded-lg text-sm font-medium hover:bg-[#507800] transition disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {isAccruing ? "Adding..." : "Add ROI"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </main>

        <AdminNav />
      </div>
    </div>
  );
}

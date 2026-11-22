"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  ScrollText,
  Search,
  RefreshCw,
  ShieldCheck,
  CreditCard,
  ArrowDownToLine,
  UserCog,
  UserX,
  KeyRound,
  Mail,
  TrendingUp,
  Settings2,
} from "lucide-react";
import AdminHeader from "@/components/ui/admin-header";
import AdminSidebar from "@/components/ui/admin-sidebar";
import AdminNav from "@/components/ui/admin-nav";

const CATEGORY_META: Record<string, { label: string; icon: any; classes: string }> = {
  payment: {
    label: "Payment",
    icon: CreditCard,
    classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  withdrawal: {
    label: "Withdrawal",
    icon: ArrowDownToLine,
    classes: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400",
  },
  user: {
    label: "User",
    icon: UserX,
    classes: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  },
  role: {
    label: "Role",
    icon: UserCog,
    classes: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  seedphrase: {
    label: "Seedphrase",
    icon: KeyRound,
    classes: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  },
  email: {
    label: "Email",
    icon: Mail,
    classes: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
  },
  investment: {
    label: "Investment",
    icon: TrendingUp,
    classes: "bg-lime-100 text-lime-700 dark:bg-lime-900/30 dark:text-lime-400",
  },
  system: {
    label: "System",
    icon: Settings2,
    classes: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  },
};

const categoryMeta = (c?: string) =>
  CATEGORY_META[c || "system"] || {
    label: c || "System",
    icon: Settings2,
    classes: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  };

function summarizeDetails(log: any): string {
  const d = log.details || {};
  const parts: string[] = [];
  if (d.from !== undefined && d.to !== undefined && d.from !== d.to) {
    parts.push(`${d.from ?? "—"} → ${d.to}`);
  }
  if (d.amount !== undefined && d.amount !== null) {
    parts.push(`$${Number(d.amount).toLocaleString()}`);
  }
  if (d.planName) parts.push(String(d.planName));
  if (d.userEmail) parts.push(String(d.userEmail));
  if (d.subject) parts.push(`"${d.subject}"`);
  if (d.successful !== undefined) parts.push(`${d.successful} sent, ${d.failed ?? 0} failed`);
  if (d.totalCredited !== undefined) parts.push(`credited $${Number(d.totalCredited).toLocaleString()}`);
  if (d.processed !== undefined) parts.push(`${d.processed} processed`);
  if (d.adminNote) parts.push(`note: ${d.adminNote}`);
  if (d.txHash) parts.push(`tx: ${String(d.txHash).slice(0, 12)}…`);
  return parts.join(" · ");
}

export default function AdminAuditPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const loadLogs = useCallback(async () => {
    setError(null);
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (categoryFilter !== "All") params.set("category", categoryFilter);
      if (search.trim()) params.set("q", search.trim());
      params.set("limit", "300");

      const res = await fetch(`/api/admin/audit?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        const msg = await res.json().catch(() => ({}));
        setError(msg?.error || `Failed to load audit logs (${res.status})`);
        setLogs([]);
        return;
      }
      const data = await res.json();
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
      if (Array.isArray(data?.categories)) setCategories(data.categories);
    } catch (e: any) {
      setError(e?.message || "Unable to load audit logs");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 300);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const summary = useMemo(() => {
    const today = new Date().toDateString();
    return {
      total: logs.length,
      today: logs.filter((l) => new Date(l.createdAt).toDateString() === today).length,
      admins: new Set(logs.map((l) => l.adminEmail).filter(Boolean)).size,
    };
  }, [logs]);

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
                Admin Audit <ScrollText className="inline w-8 h-8 text-[#72a210] align-middle" />
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Track every admin action — payments, withdrawals, roles, users and more.
              </p>
            </div>
            <button
              onClick={loadLogs}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition flex items-center gap-2 disabled:opacity-50 self-start md:self-auto"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Logged Events</p>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
                {summary.total}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Today</p>
              <h2 className="text-2xl font-semibold text-[#72a210] dark:text-[#a3d93a]">
                {summary.today}
              </h2>
            </div>
            <div className="bg-white dark:bg-gray-900 p-4 rounded-2xl shadow border border-gray-200 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400">Admins Active</p>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
                {summary.admins}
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
                placeholder="Search action, admin, or target..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#72a210]/40"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-[#72a210]/40"
            >
              <option value="All">All Categories</option>
              {[...new Set([...categories, ...Object.keys(CATEGORY_META)])]
                .filter(Boolean)
                .sort()
                .map((c) => (
                  <option key={c} value={c}>
                    {categoryMeta(c).label}
                  </option>
                ))}
            </select>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6 overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                Audit Trail
              </h2>
              <ShieldCheck className="w-6 h-6 text-[#72a210]" />
            </div>

            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-gray-500 dark:text-gray-400">
                  <th className="pb-3 pr-4 font-semibold">Time</th>
                  <th className="pb-3 pr-4 font-semibold">Admin</th>
                  <th className="pb-3 pr-4 font-semibold">Action</th>
                  <th className="pb-3 pr-4 font-semibold">Category</th>
                  <th className="pb-3 pr-4 font-semibold">Target</th>
                  <th className="pb-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      No audit events found.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const meta = categoryMeta(log.category);
                    const Icon = meta.icon;
                    return (
                      <tr
                        key={log._id}
                        className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors align-top"
                      >
                        <td className="py-3 pr-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-gray-900 dark:text-gray-100">
                            {log.adminName || "System"}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {log.adminEmail}
                          </div>
                          {log.adminRole && (
                            <span className="inline-block mt-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 uppercase">
                              {log.adminRole}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-medium text-gray-900 dark:text-gray-100">
                          {log.action}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${meta.classes}`}
                          >
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-gray-600 dark:text-gray-300">
                          {log.targetLabel || "—"}
                        </td>
                        <td className="py-3 text-gray-500 dark:text-gray-400 max-w-xs">
                          {summarizeDetails(log) || (
                            <span className="text-gray-400 dark:text-gray-500">—</span>
                          )}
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

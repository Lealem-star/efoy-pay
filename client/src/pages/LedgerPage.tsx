import { ChevronDown, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/DataState";
import { DateRangeBar } from "../components/ui/DateRangeBar";
import { PaginationBar } from "../components/ui/PaginationBar";
import { adminService } from "../services/adminService";
import type { AdminLedgerAccount, AdminLedgerJournal } from "../types/admin";
import {
  extractErrorMessage,
  formatDateTime,
  formatEtbFromSantim,
} from "../utils/format";

export function LedgerPage() {
  const [tab, setTab] = useState<"accounts" | "journals">("accounts");
  const [accounts, setAccounts] = useState<AdminLedgerAccount[]>([]);
  const [accountType, setAccountType] = useState("");
  const [journals, setJournals] = useState<AdminLedgerJournal[]>([]);
  const [journalTotal, setJournalTotal] = useState(0);
  const [journalPage, setJournalPage] = useState(1);
  const [journalType, setJournalType] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [expandedJournalId, setExpandedJournalId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await adminService.getLedgerAccounts({
        ...(accountType ? { accountType } : {}),
      });
      setAccounts(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load ledger accounts."));
    } finally {
      setLoading(false);
    }
  }, [accountType]);

  const loadJournals = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await adminService.getLedgerJournals({
        ...(journalType ? { journalType } : {}),
        ...(range.from ? { from: range.from } : {}),
        ...(range.to ? { to: range.to } : {}),
        page: journalPage,
        pageSize: 20,
      });
      setJournals(res.data);
      setJournalTotal(res.meta.total);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load ledger journals."));
    } finally {
      setLoading(false);
    }
  }, [journalType, range.from, range.to, journalPage]);

  useEffect(() => {
    if (tab === "accounts") loadAccounts();
    else loadJournals();
  }, [tab, loadAccounts, loadJournals]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setTab("accounts")}
            className={`rounded-md px-3 py-1.5 text-center text-xs font-semibold transition sm:px-3.5 ${
              tab === "accounts"
                ? "bg-[#0B2239] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Chart of Accounts & Balances
          </button>
          <button
            type="button"
            onClick={() => setTab("journals")}
            className={`rounded-md px-3 py-1.5 text-center text-xs font-semibold transition sm:px-3.5 ${
              tab === "journals"
                ? "bg-[#0B2239] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Immutable Double-Entry Journals
          </button>
        </div>

        {tab === "accounts" ? (
          <select
            value={accountType}
            onChange={(e) => setAccountType(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none sm:w-auto"
          >
            <option value="">All Account Categories</option>
            <option value="PROVIDER_CLEARING">PROVIDER_CLEARING</option>
            <option value="MERCHANT_PROCEEDS">MERCHANT_PROCEEDS</option>
            <option value="CASHIER_TIPS">CASHIER_TIPS</option>
            <option value="PLATFORM_FEE_REVENUE">PLATFORM_FEE_REVENUE</option>
            <option value="PROVIDER_FEE_PAYABLE">PROVIDER_FEE_PAYABLE</option>
            <option value="PAYOUT_HOLD_CLEARING">PAYOUT_HOLD_CLEARING</option>
            <option value="DISBURSEMENT_CLEARING">DISBURSEMENT_CLEARING</option>
            <option value="CASH_CLEARING">CASH_CLEARING</option>
            <option value="CASH_SALES_OFFSET">CASH_SALES_OFFSET</option>
          </select>
        ) : (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <select
              value={journalType}
              onChange={(e) => {
                setJournalType(e.target.value);
                setJournalPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none sm:w-auto"
            >
              <option value="">All Journal Types</option>
              <option value="PAYMENT_CONFIRMED">PAYMENT_CONFIRMED</option>
              <option value="CASH_SALE_RECORDED">CASH_SALE_RECORDED</option>
              <option value="WITHDRAWAL_HOLD">WITHDRAWAL_HOLD</option>
              <option value="WITHDRAWAL_COMPLETED">WITHDRAWAL_COMPLETED</option>
              <option value="WITHDRAWAL_REVERSED">WITHDRAWAL_REVERSED</option>
              <option value="REVERSAL">REVERSAL</option>
            </select>
            <DateRangeBar
              from={range.from}
              to={range.to}
              onChange={(next) => {
                setRange(next);
                setJournalPage(1);
              }}
              onRefresh={loadJournals}
              isRefreshing={loading}
            />
          </div>
        )}
      </div>

      {error && (
        <ErrorBanner
          message={error}
          onRetry={tab === "accounts" ? loadAccounts : loadJournals}
        />
      )}

      {loading ? (
        <LoadingState message="Reading immutable double-entry ledger..." />
      ) : tab === "accounts" ? (
        accounts.length === 0 ? (
          <EmptyState
            title="No ledger accounts found"
            description="Accounts are automatically created as providers and merchants transact."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {/* Mobile stacked cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {accounts.map((acc) => (
                <div key={acc.ledgerAccountId} className="space-y-2 p-4 text-xs tabular-nums">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0B2239]">{acc.accountType}</p>
                      <p className="truncate font-mono text-[11px] text-slate-500">
                        {acc.scopeKey}
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {acc.normalBalance}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-600">
                    {acc.merchantName ?? acc.providerCode ?? "Platform Global"}
                    {acc.userName ? ` (${acc.userName})` : ""}
                  </p>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                    <div>
                      <p className="text-[10px] uppercase text-slate-400">Debits</p>
                      <p className="text-slate-600">{formatEtbFromSantim(acc.totalDebitSantim)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-400">Credits</p>
                      <p className="text-slate-600">{formatEtbFromSantim(acc.totalCreditSantim)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-400">Balance</p>
                      <p className="font-bold text-[#0B2239]">
                        {formatEtbFromSantim(acc.balanceSantim)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Account Category</th>
                    <th className="px-4 py-3 font-semibold">Scope Key</th>
                    <th className="px-4 py-3 font-semibold">Owner / Merchant</th>
                    <th className="px-4 py-3 font-semibold">Normal</th>
                    <th className="px-4 py-3 text-right font-semibold">Debits</th>
                    <th className="px-4 py-3 text-right font-semibold">Credits</th>
                    <th className="px-4 py-3 text-right font-semibold">Computed Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {accounts.map((acc) => (
                    <tr key={acc.ledgerAccountId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-[#0B2239]">
                        {acc.accountType}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {acc.scopeKey}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {acc.merchantName ?? acc.providerCode ?? "Platform Global"}
                        {acc.userName ? ` (${acc.userName})` : ""}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {acc.normalBalance}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatEtbFromSantim(acc.totalDebitSantim)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatEtbFromSantim(acc.totalCreditSantim)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#0B2239]">
                        {formatEtbFromSantim(acc.balanceSantim)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : journals.length === 0 ? (
        <EmptyState
          title="No posted ledger journals"
          description="Balanced double-entry journals appear here once financial movements occur."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="divide-y divide-slate-100">
            {journals.map((j) => {
              const isOpen = expandedJournalId === j.id;
              return (
                <div key={j.id} className="p-4">
                  <button
                    type="button"
                    onClick={() => setExpandedJournalId(isOpen ? null : j.id)}
                    className="flex w-full flex-col gap-2 text-left text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3">
                      {isOpen ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:mt-0" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:mt-0" />
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 font-mono font-bold text-[#0B2239] break-all">
                          <span>{j.journalRef}</span>
                          <span className="rounded bg-[#0B2239]/10 px-2 py-0.5 text-[10px] font-semibold">
                            {j.journalType}
                          </span>
                        </p>
                        <p className="mt-0.5 text-slate-600">{j.description}</p>
                      </div>
                    </div>
                    <div className="pl-6 text-[11px] text-slate-500 sm:shrink-0 sm:pl-0 sm:text-right">
                      <p className="font-medium text-slate-700">
                        {j.merchant?.displayName ?? "Platform"}
                      </p>
                      <p>{formatDateTime(j.postedAt)}</p>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Account</th>
                            <th className="px-3 py-2 font-semibold">Scope Key</th>
                            <th className="px-3 py-2 font-semibold">Direction</th>
                            <th className="px-3 py-2 text-right font-semibold">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 tabular-nums">
                          {j.entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="px-3 py-2 font-semibold text-slate-700">
                                {entry.ledgerAccount?.accountType ?? entry.ledgerAccountId}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                                {entry.ledgerAccount?.scopeKey ?? "—"}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`font-mono font-bold ${
                                    entry.direction === "DEBIT"
                                      ? "text-[#0B2239]"
                                      : "text-emerald-700"
                                  }`}
                                >
                                  {entry.direction}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right font-semibold text-[#0B2239]">
                                {formatEtbFromSantim(entry.amountSantim)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <PaginationBar
            page={journalPage}
            pageSize={20}
            total={journalTotal}
            onPageChange={setJournalPage}
          />
        </div>
      )}
    </div>
  );
}

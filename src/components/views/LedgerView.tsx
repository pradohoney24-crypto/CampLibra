import React, { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { EnrichedTransaction } from '../../types/library';
import { StatusBadge } from '../StatusBadge';

interface LedgerViewProps {
  transactions: EnrichedTransaction[];
  globalSearch: string;
  onReturnTransaction: (
    transactionId: string,
    bookIds?: string[]
  ) => Promise<void>;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  transactions,
  globalSearch,
  onReturnTransaction,
}) => {
  const [statusTab, setStatusTab] = useState<
    'All' | 'Borrowed' | 'Overdue' | 'Returned'
  >('All');
  const [localSearch, setLocalSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const counts = useMemo(() => {
    return {
      All: transactions.length,
      Borrowed: transactions.filter((t) => t.TransactionStatus === 'Borrowed')
        .length,
      Overdue: transactions.filter((t) => t.ComputedStatus === 'Overdue')
        .length,
      Returned: transactions.filter((t) => t.TransactionStatus === 'Returned')
        .length,
    };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const matchesTab =
        statusTab === 'All' ||
        (statusTab === 'Borrowed' && tx.TransactionStatus === 'Borrowed') ||
        (statusTab === 'Overdue' && tx.ComputedStatus === 'Overdue') ||
        (statusTab === 'Returned' && tx.TransactionStatus === 'Returned');

      const booksText = tx.Details.map(
        (d) => `${d.BookID} ${d.BookTitle}`
      ).join(' ');

      const matchesQuery =
        !combinedQuery ||
        tx.TransactionID.toLowerCase().includes(combinedQuery) ||
        tx.BorrowerID.toLowerCase().includes(combinedQuery) ||
        tx.BorrowerName.toLowerCase().includes(combinedQuery) ||
        tx.StudentOrFacultyID.toLowerCase().includes(combinedQuery) ||
        tx.StaffName.toLowerCase().includes(combinedQuery) ||
        booksText.toLowerCase().includes(combinedQuery);

      return matchesTab && matchesQuery;
    });
  }, [transactions, statusTab, combinedQuery]);

  const handleReturn = async (txId: string, bookIds?: string[]) => {
    const key = bookIds ? `${txId}:${bookIds.join(',')}` : txId;
    setBusyKey(key);
    try {
      await onReturnTransaction(txId, bookIds);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', 'Borrowed', 'Overdue', 'Returned'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                statusTab === tab
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search Tx ID, borrower, staff, or book..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Transactions Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Tx ID</th>
                <th className="py-3 px-3">Borrower</th>
                <th className="py-3 px-3">Books Borrowed</th>
                <th className="py-3 px-3">Processed By</th>
                <th className="py-3 px-3">Borrow Date</th>
                <th className="py-3 px-3">Due Date</th>
                <th className="py-3 px-3">Return Date</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No transactions match this filter.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr
                    key={tx.TransactionID}
                    className="hover:bg-slate-50/80 transition-colors align-top"
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {tx.TransactionID}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-medium text-slate-950">
                        {tx.BorrowerName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        {tx.BorrowerID} · {tx.StudentOrFacultyID}
                      </p>
                    </td>
                    <td className="py-3 px-3 min-w-[220px]">
                      <div className="space-y-1.5">
                        {tx.Details.map((detail) => (
                          <div
                            key={`${tx.TransactionID}-${detail.BookID}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-slate-900">
                              <span className="font-mono text-slate-500 mr-1.5">
                                {detail.BookID}
                              </span>
                              {detail.BookTitle}
                            </span>
                            {tx.Details.length > 1 &&
                              tx.TransactionStatus === 'Borrowed' &&
                              !detail.ReturnDate && (
                                <button
                                  type="button"
                                  disabled={
                                    busyKey ===
                                    `${tx.TransactionID}:${detail.BookID}`
                                  }
                                  onClick={() =>
                                    handleReturn(tx.TransactionID, [
                                      detail.BookID,
                                    ])
                                  }
                                  className="text-[11px] font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                                >
                                  Return item
                                </button>
                              )}
                            {detail.ReturnDate && tx.Details.length > 1 && (
                              <span className="text-[11px] font-mono text-slate-500 shrink-0">
                                Ret {detail.ReturnDate}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="text-slate-800">{tx.StaffName}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {tx.StaffID}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {tx.BorrowDate}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {tx.DueDate}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {tx.ReturnDate ?? '—'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge
                        status={tx.ComputedStatus}
                        label={
                          tx.ComputedStatus === 'Overdue'
                            ? `Overdue (${tx.DaysOverdue}d)`
                            : tx.ComputedStatus
                        }
                      />
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      {tx.TransactionStatus === 'Borrowed' ? (
                        <button
                          type="button"
                          disabled={busyKey === tx.TransactionID}
                          onClick={() => handleReturn(tx.TransactionID)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {busyKey === tx.TransactionID
                            ? 'Returning...'
                            : 'Return All'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Closed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

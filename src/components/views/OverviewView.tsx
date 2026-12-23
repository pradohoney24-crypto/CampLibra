import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';
import type {
  Book,
  Category,
  EnrichedTransaction,
  LibraryMetrics,
} from '../../types/library';
import { StatusBadge } from '../StatusBadge';
import type { NavSection } from '../Sidebar';

interface OverviewViewProps {
  metrics: LibraryMetrics;
  books: Book[];
  categories: Category[];
  transactions: EnrichedTransaction[];
  loanPolicy: {
    borrowingPeriodDays: number;
    maxBooksPerBorrower: number;
  };
  globalSearch: string;
  onOpenIssueModal: (bookId?: string) => void;
  onReturnTransaction: (transactionId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  metrics,
  books,
  categories,
  transactions,
  loanPolicy,
  globalSearch,
  onOpenIssueModal,
  onReturnTransaction,
  onNavigate,
}) => {
  const [availabilityFilter, setAvailabilityFilter] = useState<
    'All' | 'Available' | 'Borrowed'
  >('All');
  const [returningId, setReturningId] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.CategoryID, c.CategoryName])),
    [categories]
  );

  const filteredBooks = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return books.filter((b) => {
      const matchesStatus =
        availabilityFilter === 'All' || b.Status === availabilityFilter;
      const cat = categoryMap.get(b.CategoryID) ?? '';
      const matchesQuery =
        !q ||
        b.BookID.toLowerCase().includes(q) ||
        b.Title.toLowerCase().includes(q) ||
        b.Author.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [books, availabilityFilter, globalSearch, categoryMap]);

  const recentTransactions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (!q) return true;
        const bookTitles = tx.Details.map((d) => d.BookTitle).join(' ');
        return (
          tx.TransactionID.toLowerCase().includes(q) ||
          tx.BorrowerName.toLowerCase().includes(q) ||
          tx.BorrowerID.toLowerCase().includes(q) ||
          tx.StaffID.toLowerCase().includes(q) ||
          bookTitles.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [transactions, globalSearch]);

  const overdueTransactions = useMemo(
    () => transactions.filter((tx) => tx.ComputedStatus === 'Overdue'),
    [transactions]
  );

  const handleQuickReturn = async (txId: string) => {
    setReturningId(txId);
    try {
      await onReturnTransaction(txId);
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Cards matching the reference layout */}
      <section
        aria-label="Library Key Performance Indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Books</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {metrics.totalTitles} Titles
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {metrics.totalCopies} Total Copies · {metrics.availableCopies} Available
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Current Borrowed</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {metrics.borrowedTitlesCount}/{metrics.totalTitles}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {metrics.borrowedRatioPercent}% Titles Out · {metrics.activeLoansCount}{' '}
            Active Loans
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Active Borrowers</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {metrics.activeBorrowersCount} Registered
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {metrics.overdueLoansCount > 0 ? (
              <span className="text-red-700 font-medium">
                {metrics.overdueLoansCount} Overdue Loan
                {metrics.overdueLoansCount > 1 ? 's' : ''} Flagged
              </span>
            ) : (
              'All Borrowers in Good Standing'
            )}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Loan Policy</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {loanPolicy.borrowingPeriodDays} Days
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            Max {loanPolicy.maxBooksPerBorrower} Books per Borrower
          </p>
        </div>
      </section>

      {/* Overdue Alert Strip (only shown when overdue loans exist) */}
      {overdueTransactions.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="h-4.5 w-4.5 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-sm text-red-900">
              <span className="font-semibold tabular-nums">
                {overdueTransactions.length} borrowing transaction
                {overdueTransactions.length > 1 ? 's are' : ' is'} overdue.
              </span>{' '}
              <span className="text-red-800">
                Borrowers:{' '}
                {overdueTransactions
                  .slice(0, 3)
                  .map((t) => `${t.BorrowerName} (${t.DaysOverdue}d)`)
                  .join(', ')}
                {overdueTransactions.length > 3
                  ? ` +${overdueTransactions.length - 3} more`
                  : ''}
                .
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 hover:text-red-950 whitespace-nowrap shrink-0"
          >
            Review Overdue Ledger
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Two-Column Data Panels matching the reference layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Left Panel: Book Availability Status */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Book Availability Status
              </h2>
              <p className="text-xs text-slate-500">
                Live inventory synced on every borrow and return
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Available', 'Borrowed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAvailabilityFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    availabilityFilter === tab
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-3">Book ID</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Author</th>
                  <th className="py-2.5 px-3 text-right">Copies</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBooks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No books match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredBooks.map((book) => (
                    <tr
                      key={book.BookID}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 pl-5 pr-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                        {book.BookID}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-slate-900 leading-snug">
                          {book.Title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {categoryMap.get(book.CategoryID) ?? book.CategoryID}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {book.Author}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {book.AvailableCopies}/{book.TotalCopies}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                        {book.Status === 'Available' ? (
                          <button
                            type="button"
                            onClick={() => onOpenIssueModal(book.BookID)}
                            className="inline-flex items-center gap-1.5 group"
                            title="Issue this book"
                          >
                            <StatusBadge status="Available" />
                          </button>
                        ) : (
                          <StatusBadge status="Borrowed" />
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Showing {filteredBooks.length} of {books.length} catalog titles
            </span>
            <button
              type="button"
              onClick={() => onNavigate('catalogue')}
              className="font-semibold text-slate-900 hover:underline whitespace-nowrap"
            >
              Open Full Catalogue
            </button>
          </div>
        </section>

        {/* Right Panel: Recent Borrowing Activity */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Recent Borrowing Activity
              </h2>
              <p className="text-xs text-slate-500">
                Latest transactions with due dates and return actions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-semibold text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-2">Tx ID</th>
                  <th className="py-2.5 px-2">Borrower</th>
                  <th className="py-2.5 px-2">Book Title</th>
                  <th className="py-2.5 px-2">Due Date</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No borrowing transactions found.
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx) => {
                    const primaryBook = tx.Details[0]?.BookTitle ?? '—';
                    const extraCount = Math.max(0, tx.Details.length - 1);
                    return (
                      <tr
                        key={tx.TransactionID}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 pl-5 pr-2 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                          {tx.TransactionID}
                        </td>
                        <td className="py-2.5 px-2">
                          <p className="font-medium text-slate-900 leading-snug">
                            {tx.BorrowerName}
                          </p>
                          <p className="text-xs text-slate-500 font-mono">
                            {tx.BorrowerID} · Staff {tx.StaffID}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 max-w-[180px]">
                          <p className="text-slate-900 truncate">
                            {primaryBook}
                          </p>
                          {extraCount > 0 && (
                            <p className="text-xs text-slate-500">
                              +{extraCount} more book{extraCount > 1 ? 's' : ''}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {tx.DueDate}
                        </td>
                        <td className="py-2.5 pl-2 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2 justify-end">
                            <StatusBadge
                              status={tx.ComputedStatus}
                              label={
                                tx.ComputedStatus === 'Overdue'
                                  ? `Overdue (${tx.DaysOverdue}d)`
                                  : tx.ComputedStatus
                              }
                            />
                            {tx.TransactionStatus === 'Borrowed' && (
                              <button
                                type="button"
                                disabled={returningId === tx.TransactionID}
                                onClick={() => handleQuickReturn(tx.TransactionID)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                                title="Mark as Returned"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Return
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              {metrics.activeLoansCount} active · {metrics.returnedLoansCount}{' '}
              returned
            </span>
            <button
              type="button"
              onClick={() => onNavigate('issue-return')}
              className="font-semibold text-slate-900 hover:underline whitespace-nowrap"
            >
              Open Circulation Desk
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

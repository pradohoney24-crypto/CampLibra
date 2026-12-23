import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, RotateCcw, Search } from 'lucide-react';
import type {
  Book,
  Borrower,
  Category,
  EnrichedTransaction,
  Staff,
} from '../../types/library';
import {
  addDaysToIsoDate,
  getActiveLoanCountByBorrower,
  getTodayDateString,
} from '../../lib/libraryUtils';
import { StatusBadge } from '../StatusBadge';

interface IssueReturnViewProps {
  borrowers: Borrower[];
  books: Book[];
  categories: Category[];
  transactions: EnrichedTransaction[];
  activeStaff: Staff | undefined;
  maxBooksPerBorrower: number;
  borrowingPeriodDays: number;
  onSubmitIssue: (payload: {
    BorrowerID: string;
    StaffID: string;
    BookIDs: string[];
    BorrowDate: string;
  }) => Promise<void>;
  onReturnTransaction: (
    transactionId: string,
    bookIds?: string[]
  ) => Promise<void>;
}

export const IssueReturnView: React.FC<IssueReturnViewProps> = ({
  borrowers,
  books,
  categories,
  transactions,
  activeStaff,
  maxBooksPerBorrower,
  borrowingPeriodDays,
  onSubmitIssue,
  onReturnTransaction,
}) => {
  const activeBorrowers = useMemo(
    () => borrowers.filter((b) => b.AccountStatus === 'Active'),
    [borrowers]
  );

  const [selectedBorrowerId, setSelectedBorrowerId] = useState(
    activeBorrowers[0]?.BorrowerID ?? ''
  );
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [borrowDate, setBorrowDate] = useState(getTodayDateString());
  const [bookSearch, setBookSearch] = useState('');
  const [returnSearch, setReturnSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeLoanCounts = useMemo(
    () => getActiveLoanCountByBorrower(transactions),
    [transactions]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.CategoryID, c.CategoryName])),
    [categories]
  );

  const selectedBorrower = borrowers.find(
    (b) => b.BorrowerID === selectedBorrowerId
  );
  const currentLoans = selectedBorrower
    ? activeLoanCounts.get(selectedBorrower.BorrowerID) ?? 0
    : 0;
  const remainingQuota = Math.max(0, maxBooksPerBorrower - currentLoans);
  const computedDueDate = addDaysToIsoDate(borrowDate, borrowingPeriodDays);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return books.filter((b) => {
      const cat = categoryMap.get(b.CategoryID) ?? '';
      return (
        !q ||
        b.BookID.toLowerCase().includes(q) ||
        b.Title.toLowerCase().includes(q) ||
        b.Author.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [books, bookSearch, categoryMap]);

  const activeTransactions = useMemo(() => {
    const q = returnSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tx.TransactionStatus !== 'Borrowed') return false;
      if (!q) return true;
      const booksStr = tx.Details.map((d) => `${d.BookID} ${d.BookTitle}`).join(
        ' '
      );
      return (
        tx.TransactionID.toLowerCase().includes(q) ||
        tx.BorrowerName.toLowerCase().includes(q) ||
        tx.BorrowerID.toLowerCase().includes(q) ||
        booksStr.toLowerCase().includes(q)
      );
    });
  }, [transactions, returnSearch]);

  const toggleBook = (bookId: string) => {
    setFeedback(null);
    setSelectedBookIds((prev) => {
      if (prev.includes(bookId)) {
        return prev.filter((id) => id !== bookId);
      }
      if (prev.length >= remainingQuota) {
        setFeedback({
          type: 'error',
          text: `Limit reached: ${selectedBorrower?.FirstName ?? 'This borrower'} can borrow at most ${remainingQuota} more book(s).`,
        });
        return prev;
      }
      return [...prev, bookId];
    });
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedBorrowerId || selectedBookIds.length === 0 || !activeStaff) {
      setFeedback({
        type: 'error',
        text: 'Select an active borrower and at least one available book.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitIssue({
        BorrowerID: selectedBorrowerId,
        StaffID: activeStaff.StaffID,
        BookIDs: selectedBookIds,
        BorrowDate: borrowDate,
      });
      setSelectedBookIds([]);
      setFeedback({
        type: 'success',
        text: `Issued ${selectedBookIds.length} book(s) to ${selectedBorrower?.FirstName} ${selectedBorrower?.LastName}. Due ${computedDueDate}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to issue books.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturn = async (txId: string) => {
    setReturningId(txId);
    setFeedback(null);
    try {
      await onReturnTransaction(txId);
      setFeedback({
        type: 'success',
        text: `Transaction ${txId} marked returned and book inventory updated automatically.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to return books.',
      });
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Issue Desk */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <h2 className="font-display text-base font-bold text-slate-950">
              Issue Books to Borrower
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Enforces Active status (Rule 9), 5-book cap (Rule 7), and 14-day period (Rule 8)
            </p>
          </div>

          <form onSubmit={handleIssue} className="p-5 space-y-4">
            <div>
              <label
                htmlFor="desk-borrower"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Borrower (Active Only)
              </label>
              <select
                id="desk-borrower"
                value={selectedBorrowerId}
                onChange={(e) => {
                  setSelectedBorrowerId(e.target.value);
                  setSelectedBookIds([]);
                  setFeedback(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                {borrowers.map((b) => {
                  const out = activeLoanCounts.get(b.BorrowerID) ?? 0;
                  const inactive = b.AccountStatus !== 'Active';
                  return (
                    <option
                      key={b.BorrowerID}
                      value={b.BorrowerID}
                      disabled={inactive}
                    >
                      {b.BorrowerID} · {b.FirstName} {b.LastName} ({b.StudentOrFacultyID})
                      {inactive
                        ? ' — Inactive'
                        : ` — ${out}/${maxBooksPerBorrower} borrowed`}
                    </option>
                  );
                })}
              </select>

              {selectedBorrower && (
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                  <span className="tabular-nums">
                    Active loans: <strong>{currentLoans}</strong> / {maxBooksPerBorrower}
                  </span>
                  <span className="tabular-nums text-emerald-700 font-medium">
                    Remaining quota: {remainingQuota} book{remainingQuota === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="desk-borrow-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Borrow Date
                </label>
                <input
                  id="desk-borrow-date"
                  type="date"
                  value={borrowDate}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                  required
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Auto Due Date (+14 Days)
                </span>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-800">
                  {computedDueDate}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Select Books ({selectedBookIds.length} queued)
                </span>
                <div className="relative w-52">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookSearch}
                    onChange={(e) => setBookSearch(e.target.value)}
                    placeholder="Search catalog..."
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {filteredBooks.map((book) => {
                  const avail =
                    book.AvailableCopies > 0 && book.Status === 'Available';
                  const checked = selectedBookIds.includes(book.BookID);
                  return (
                    <button
                      key={book.BookID}
                      type="button"
                      disabled={!avail}
                      onClick={() => toggleBook(book.BookID)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                        !avail
                          ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                          : checked
                            ? 'bg-emerald-50/70'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : avail
                                ? 'border-slate-300 bg-white'
                                : 'border-slate-200 bg-slate-100'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            <span className="font-mono text-xs text-slate-500 mr-1.5">
                              {book.BookID}
                            </span>
                            {book.Title}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {book.Author} ·{' '}
                            {categoryMap.get(book.CategoryID) ?? book.CategoryID}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums shrink-0 text-slate-600">
                        {avail
                          ? `${book.AvailableCopies}/${book.TotalCopies}`
                          : 'Out'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500">
                Staff:{' '}
                <strong className="text-slate-800">
                  {activeStaff
                    ? `${activeStaff.StaffID} (${activeStaff.FirstName} ${activeStaff.LastName})`
                    : '—'}
                </strong>
              </span>
              <button
                type="submit"
                disabled={
                  submitting || selectedBookIds.length === 0 || remainingQuota === 0
                }
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {submitting
                  ? 'Processing...'
                  : `Issue ${selectedBookIds.length || ''} Book${
                      selectedBookIds.length === 1 ? '' : 's'
                    }`}
              </button>
            </div>
          </form>
        </section>

        {/* Return Desk */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Return Desk ({activeTransactions.length} Open)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Returning automatically increments available stock (Rule 10)
              </p>
            </div>
            <div className="relative w-48">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={returnSearch}
                onChange={(e) => setReturnSearch(e.target.value)}
                placeholder="Filter open loans..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {activeTransactions.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                All borrowed books have been returned.
              </div>
            ) : (
              activeTransactions.map((tx) => (
                <div
                  key={tx.TransactionID}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-800">
                        {tx.TransactionID}
                      </span>
                      <span className="text-sm font-semibold text-slate-950">
                        {tx.BorrowerName}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        ({tx.BorrowerID})
                      </span>
                      <StatusBadge
                        status={tx.ComputedStatus}
                        label={
                          tx.ComputedStatus === 'Overdue'
                            ? `Overdue (${tx.DaysOverdue}d)`
                            : 'Borrowed'
                        }
                      />
                    </div>
                    <p className="text-xs text-slate-700">
                      {tx.Details.map((d) => `${d.BookID} · ${d.BookTitle}`).join(
                        ', '
                      )}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      Borrowed {tx.BorrowDate} · Due {tx.DueDate}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={returningId === tx.TransactionID}
                    onClick={() => handleReturn(tx.TransactionID)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {returningId === tx.TransactionID
                      ? 'Returning...'
                      : 'Mark Returned'}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

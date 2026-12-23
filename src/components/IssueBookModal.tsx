import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Search, X } from 'lucide-react';
import type {
  Book,
  Borrower,
  Category,
  EnrichedTransaction,
  Staff,
} from '../types/library';
import {
  addDaysToIsoDate,
  getActiveLoanCountByBorrower,
  getTodayDateString,
} from '../lib/libraryUtils';

interface IssueBookModalProps {
  open: boolean;
  onClose: () => void;
  borrowers: Borrower[];
  books: Book[];
  categories: Category[];
  transactions: EnrichedTransaction[];
  activeStaff: Staff | undefined;
  initialBookId?: string | null;
  maxBooksPerBorrower: number;
  borrowingPeriodDays: number;
  onSubmitIssue: (payload: {
    BorrowerID: string;
    StaffID: string;
    BookIDs: string[];
    BorrowDate: string;
  }) => Promise<void>;
}

export const IssueBookModal: React.FC<IssueBookModalProps> = ({
  open,
  onClose,
  borrowers,
  books,
  categories,
  transactions,
  activeStaff,
  initialBookId,
  maxBooksPerBorrower,
  borrowingPeriodDays,
  onSubmitIssue,
}) => {
  const [selectedBorrowerId, setSelectedBorrowerId] = useState('');
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [borrowDate, setBorrowDate] = useState(getTodayDateString());
  const [bookFilter, setBookFilter] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLoanCounts = useMemo(
    () => getActiveLoanCountByBorrower(transactions),
    [transactions]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.CategoryID, c.CategoryName])),
    [categories]
  );

  const activeBorrowers = useMemo(
    () => borrowers.filter((b) => b.AccountStatus === 'Active'),
    [borrowers]
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBookFilter('');
    setBorrowDate(getTodayDateString());
    setSelectedBookIds(initialBookId ? [initialBookId] : []);

    const firstEligible =
      activeBorrowers.find(
        (b) => (activeLoanCounts.get(b.BorrowerID) ?? 0) < maxBooksPerBorrower
      ) ?? activeBorrowers[0];
    setSelectedBorrowerId(firstEligible?.BorrowerID ?? '');
  }, [open, initialBookId, activeBorrowers, activeLoanCounts, maxBooksPerBorrower]);

  if (!open) return null;

  const selectedBorrower = borrowers.find(
    (b) => b.BorrowerID === selectedBorrowerId
  );
  const currentBorrowerOut = selectedBorrower
    ? activeLoanCounts.get(selectedBorrower.BorrowerID) ?? 0
    : 0;
  const remainingQuota = Math.max(0, maxBooksPerBorrower - currentBorrowerOut);
  const dueDatePreview = addDaysToIsoDate(borrowDate, borrowingPeriodDays);

  const availableBooks = books.filter((b) => {
    const query = bookFilter.trim().toLowerCase();
    const catName = categoryMap.get(b.CategoryID) ?? '';
    const matchesSearch =
      !query ||
      b.BookID.toLowerCase().includes(query) ||
      b.Title.toLowerCase().includes(query) ||
      b.Author.toLowerCase().includes(query) ||
      catName.toLowerCase().includes(query);
    return matchesSearch;
  });

  const toggleBook = (bookId: string) => {
    setError(null);
    setSelectedBookIds((prev) => {
      if (prev.includes(bookId)) {
        return prev.filter((id) => id !== bookId);
      }
      if (prev.length >= remainingQuota) {
        setError(
          `Quota reached: ${selectedBorrower?.FirstName ?? 'Borrower'} can borrow at most ${remainingQuota} more book(s) under the 5-book limit.`
        );
        return prev;
      }
      return [...prev, bookId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedBorrowerId) {
      setError('Please select a registered active borrower.');
      return;
    }
    if (selectedBookIds.length === 0) {
      setError('Please select at least one available book to issue.');
      return;
    }
    if (!activeStaff) {
      setError('No active staff operator selected.');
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
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to issue selected books.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-book-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2
              id="issue-book-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Issue Book Transaction
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              14-day loan period · Max {maxBooksPerBorrower} books per active borrower
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Borrower & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="modal-borrower"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Registered Active Borrower
              </label>
              <select
                id="modal-borrower"
                value={selectedBorrowerId}
                onChange={(e) => {
                  setSelectedBorrowerId(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {borrowers.map((b) => {
                  const count = activeLoanCounts.get(b.BorrowerID) ?? 0;
                  const disabled = b.AccountStatus !== 'Active';
                  return (
                    <option
                      key={b.BorrowerID}
                      value={b.BorrowerID}
                      disabled={disabled}
                    >
                      {b.BorrowerID} · {b.FirstName} {b.LastName} ({b.StudentOrFacultyID})
                      {disabled
                        ? ' — Inactive'
                        : ` — ${count}/${maxBooksPerBorrower} out`}
                    </option>
                  );
                })}
              </select>
              {selectedBorrower && (
                <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                  Current active loans:{' '}
                  <span className="font-semibold text-slate-900">
                    {currentBorrowerOut} / {maxBooksPerBorrower}
                  </span>{' '}
                  · Remaining allowance:{' '}
                  <span className="font-semibold text-emerald-700">
                    {remainingQuota}
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="modal-borrow-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Borrow Date
                </label>
                <input
                  id="modal-borrow-date"
                  type="date"
                  value={borrowDate}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                  required
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Due Date (+14d)
                </span>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-800">
                  {dueDatePreview || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Book Selection */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label
                htmlFor="modal-book-search"
                className="text-xs font-semibold text-slate-700"
              >
                Select Books to Issue ({selectedBookIds.length} selected)
              </label>
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="modal-book-search"
                  type="text"
                  value={bookFilter}
                  onChange={(e) => setBookFilter(e.target.value)}
                  placeholder="Filter by ID, title, or author..."
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {availableBooks.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No books match your filter.
                </div>
              ) : (
                availableBooks.map((book) => {
                  const isAvailable =
                    book.AvailableCopies > 0 && book.Status === 'Available';
                  const checked = selectedBookIds.includes(book.BookID);
                  return (
                    <button
                      key={book.BookID}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => toggleBook(book.BookID)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        !isAvailable
                          ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                          : checked
                            ? 'bg-emerald-50/70 text-slate-900'
                            : 'hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : isAvailable
                                ? 'border-slate-300 bg-white'
                                : 'border-slate-200 bg-slate-100'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            <span className="font-mono text-xs text-slate-500 mr-2">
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
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700'
                        }`}
                      >
                        {isAvailable
                          ? `${book.AvailableCopies}/${book.TotalCopies} avail`
                          : 'Borrowed'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500">
              Recorded by{' '}
              <span className="font-semibold text-slate-800">
                {activeStaff
                  ? `${activeStaff.StaffID} (${activeStaff.FirstName} ${activeStaff.LastName})`
                  : 'Staff'}
              </span>
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || selectedBookIds.length === 0 || remainingQuota === 0}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {submitting
                  ? 'Issuing...'
                  : `Confirm Issue (${selectedBookIds.length})`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type {
  Book,
  Category,
  EnrichedTransaction,
} from '../../types/library';
import { downloadCsv } from '../../lib/api';
import { StatusBadge } from '../StatusBadge';

interface ReportsViewProps {
  books: Book[];
  categories: Category[];
  transactions: EnrichedTransaction[];
  asOfDate: string;
}

type ReportTab = 'inventory' | 'history' | 'most-borrowed' | 'overdue';

export const ReportsView: React.FC<ReportsViewProps> = ({
  books,
  categories,
  transactions,
  asOfDate,
}) => {
  const [reportTab, setReportTab] = useState<ReportTab>('inventory');

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.CategoryID, c.CategoryName])),
    [categories]
  );

  const mostBorrowed = useMemo(() => {
    const counts = new Map<
      string,
      { borrowCount: number; totalCopiesBorrowed: number; activeNow: number }
    >();
    for (const book of books) {
      counts.set(book.BookID, {
        borrowCount: 0,
        totalCopiesBorrowed: 0,
        activeNow: 0,
      });
    }
    for (const tx of transactions) {
      for (const detail of tx.Details) {
        const entry = counts.get(detail.BookID) ?? {
          borrowCount: 0,
          totalCopiesBorrowed: 0,
          activeNow: 0,
        };
        entry.borrowCount += 1;
        entry.totalCopiesBorrowed += detail.Quantity;
        if (!detail.ReturnDate) {
          entry.activeNow += detail.Quantity;
        }
        counts.set(detail.BookID, entry);
      }
    }

    return books
      .map((book) => ({
        book,
        categoryName: categoryMap.get(book.CategoryID) ?? book.CategoryID,
        ...(counts.get(book.BookID) ?? {
          borrowCount: 0,
          totalCopiesBorrowed: 0,
          activeNow: 0,
        }),
      }))
      .sort(
        (a, b) =>
          b.totalCopiesBorrowed - a.totalCopiesBorrowed ||
          a.book.BookID.localeCompare(b.book.BookID)
      );
  }, [books, transactions, categoryMap]);

  const maxBorrowedCount = Math.max(
    1,
    ...mostBorrowed.map((item) => item.totalCopiesBorrowed)
  );

  const overdueList = useMemo(
    () =>
      transactions
        .filter((tx) => tx.ComputedStatus === 'Overdue')
        .sort((a, b) => b.DaysOverdue - a.DaysOverdue),
    [transactions]
  );

  const handleExportCsv = () => {
    if (reportTab === 'inventory') {
      downloadCsv(
        `camp-libra-inventory-${asOfDate}.csv`,
        [
          'BookID',
          'Title',
          'Author',
          'Publisher',
          'PublicationYear',
          'Category',
          'TotalCopies',
          'AvailableCopies',
          'Status',
        ],
        books.map((b) => [
          b.BookID,
          b.Title,
          b.Author,
          b.Publisher,
          b.PublicationYear,
          categoryMap.get(b.CategoryID) ?? b.CategoryID,
          b.TotalCopies,
          b.AvailableCopies,
          b.Status,
        ])
      );
    } else if (reportTab === 'history') {
      downloadCsv(
        `camp-libra-borrowing-history-${asOfDate}.csv`,
        [
          'TransactionID',
          'BorrowerID',
          'BorrowerName',
          'StaffID',
          'StaffName',
          'Books',
          'BorrowDate',
          'DueDate',
          'ReturnDate',
          'Status',
        ],
        transactions.map((tx) => [
          tx.TransactionID,
          tx.BorrowerID,
          tx.BorrowerName,
          tx.StaffID,
          tx.StaffName,
          tx.Details.map((d) => `${d.BookID} (${d.BookTitle})`).join('; '),
          tx.BorrowDate,
          tx.DueDate,
          tx.ReturnDate ?? '',
          tx.ComputedStatus,
        ])
      );
    } else if (reportTab === 'most-borrowed') {
      downloadCsv(
        `camp-libra-most-borrowed-${asOfDate}.csv`,
        [
          'Rank',
          'BookID',
          'Title',
          'Author',
          'Category',
          'TotalTimesBorrowed',
          'ActiveLoans',
          'CurrentStatus',
        ],
        mostBorrowed.map((row, idx) => [
          idx + 1,
          row.book.BookID,
          row.book.Title,
          row.book.Author,
          row.categoryName,
          row.totalCopiesBorrowed,
          row.activeNow,
          row.book.Status,
        ])
      );
    } else {
      downloadCsv(
        `camp-libra-overdue-report-${asOfDate}.csv`,
        [
          'TransactionID',
          'BorrowerID',
          'BorrowerName',
          'StudentOrFacultyID',
          'ContactNumber',
          'Books',
          'DueDate',
          'DaysOverdue',
        ],
        overdueList.map((tx) => [
          tx.TransactionID,
          tx.BorrowerID,
          tx.BorrowerName,
          tx.StudentOrFacultyID,
          tx.BorrowerContact,
          tx.Details.map((d) => d.BookTitle).join('; '),
          tx.DueDate,
          tx.DaysOverdue,
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 p-4 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'inventory', label: 'Inventory List' },
              { id: 'history', label: 'Borrowing History' },
              { id: 'most-borrowed', label: 'Most Borrowed Books' },
              {
                id: 'overdue',
                label: `Overdue Tracking (${overdueList.length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setReportTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
                reportTab === item.id
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Content */}
      <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950">
              {reportTab === 'inventory' && 'Library Inventory Report'}
              {reportTab === 'history' && 'Complete Borrowing History Report'}
              {reportTab === 'most-borrowed' && 'Most Borrowed Books Ranking'}
              {reportTab === 'overdue' && 'Overdue Books & Borrower Follow-Up'}
            </h2>
            <p className="text-xs text-slate-500 font-mono">
              USTP CDO Main Library · Generated as of {asOfDate}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {reportTab === 'inventory' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Book ID</th>
                  <th className="py-3 px-3">Title</th>
                  <th className="py-3 px-3">Author</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Available</th>
                  <th className="py-3 pl-3 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {books.map((b) => (
                  <tr key={b.BookID}>
                    <td className="py-2.5 pl-5 pr-3 font-mono text-xs font-semibold text-slate-700">
                      {b.BookID}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {b.Title}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{b.Author}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {categoryMap.get(b.CategoryID) ?? b.CategoryID}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {b.TotalCopies}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      {b.AvailableCopies}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      <StatusBadge status={b.Status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportTab === 'history' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Tx ID</th>
                  <th className="py-3 px-3">Borrower</th>
                  <th className="py-3 px-3">Staff</th>
                  <th className="py-3 px-3">Book(s)</th>
                  <th className="py-3 px-3">Borrow Date</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 px-3">Return Date</th>
                  <th className="py-3 pl-3 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transactions.map((tx) => (
                  <tr key={tx.TransactionID}>
                    <td className="py-2.5 pl-5 pr-3 font-mono text-xs font-semibold">
                      {tx.TransactionID}
                    </td>
                    <td className="py-2.5 px-3">{tx.BorrowerName}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {tx.StaffID} · {tx.StaffName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">
                      {tx.Details.map((d) => d.BookTitle).join(', ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs tabular-nums">
                      {tx.BorrowDate}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs tabular-nums">
                      {tx.DueDate}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs tabular-nums">
                      {tx.ReturnDate ?? '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      <StatusBadge status={tx.ComputedStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportTab === 'most-borrowed' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Rank</th>
                  <th className="py-3 px-3">Book ID</th>
                  <th className="py-3 px-3">Title & Author</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Borrow Frequency</th>
                  <th className="py-3 pl-3 pr-5 text-right">Total Loans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {mostBorrowed.map((row, idx) => {
                  const pct = Math.round(
                    (row.totalCopiesBorrowed / maxBorrowedCount) * 100
                  );
                  return (
                    <tr key={row.book.BookID}>
                      <td className="py-2.5 pl-5 pr-3 font-mono text-xs font-bold text-slate-600 tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-700">
                        {row.book.BookID}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-slate-950">
                          {row.book.Title}
                        </p>
                        <p className="text-xs text-slate-500">{row.book.Author}</p>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {row.categoryName}
                      </td>
                      <td className="py-2.5 px-3 w-52">
                        <div className="h-2 w-full rounded-sm bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {row.totalCopiesBorrowed}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {reportTab === 'overdue' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Tx ID</th>
                  <th className="py-3 px-3">Borrower</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Books Out</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 pl-3 pr-5 text-right">Days Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {overdueList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No overdue transactions as of {asOfDate}.
                    </td>
                  </tr>
                ) : (
                  overdueList.map((tx) => (
                    <tr key={tx.TransactionID}>
                      <td className="py-2.5 pl-5 pr-3 font-mono text-xs font-semibold text-slate-800">
                        {tx.TransactionID}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-slate-950">
                          {tx.BorrowerName}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {tx.BorrowerID} · {tx.StudentOrFacultyID}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700">
                        {tx.BorrowerContact}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">
                        {tx.Details.map((d) => `${d.BookID} (${d.BookTitle})`).join(
                          ', '
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-slate-700">
                        {tx.DueDate}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right">
                        <StatusBadge
                          status="Overdue"
                          label={`${tx.DaysOverdue} days`}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};

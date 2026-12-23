import LostBooksPanel from './components/LostBooksPanel';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Plus, Search } from 'lucide-react';
import type { AccountStatus, LibraryStatePayload } from './types/library';
import {
  createBookApi,
  createBorrowerApi,
  createCategoryApi,
  createStaffApi,
  createTransactionApi,
  fetchLibraryState,
  resetLibraryState,
  returnTransactionApi,
  updateBookApi,
  updateBorrowerApi,
  updateCategoryApi,
} from './lib/api';
import { Sidebar, type NavSection } from './components/Sidebar';
import { IssueBookModal } from './components/IssueBookModal';
import { OverviewView } from './components/views/OverviewView';
import { ShelvesView } from './components/views/ShelvesView';
import { CatalogueView } from './components/views/CatalogueView';
import { LedgerView } from './components/views/LedgerView';
import { IssueReturnView } from './components/views/IssueReturnView';
import { DirectoryView } from './components/views/DirectoryView';
import { ReportsView } from './components/views/ReportsView';
import { BlueprintView } from './components/views/BlueprintView';

const SECTION_META: Record<
  NavSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Operations Overview',
    subtitle: 'USTP CDO Main Library · Academic Year 2026',
  },
  shelves: {
    title: 'Book & Shelves',
    subtitle: 'Subject categories and shelf allocation across the collection',
  },
  catalogue: {
    title: 'Book Catalogue',
    subtitle: 'Centralized inventory search, book registration, and stock tracking',
  },
  ledger: {
    title: 'Borrowing Ledger',
    subtitle: 'Complete borrowing history, due dates, and overdue flags',
  },
  'issue-return': {
    title: 'Issue & Return Desk',
    subtitle: 'Process multi-book loans and instant returns with rule validation',
  },
  directory: {
    title: 'Staff & Borrowers',
    subtitle: 'Registered student/faculty borrowers and library desk operators',
  },
  reports: {
    title: 'Reports & Exports',
    subtitle: 'Inventory lists, borrowing history, most borrowed titles, and overdue logs',
  },
  blueprint: {
    title: 'System Blueprint',
    subtitle: 'Enforced business rules, 3NF relational schema, and proposal documentation',
  },
};

export default function App() {
  const [library, setLibrary] = useState<LibraryStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [activeStaffId, setActiveStaffId] = useState('S001');
  const [globalSearch, setGlobalSearch] = useState('');
  const [catalogueCategoryFilter, setCatalogueCategoryFilter] = useState('All');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueInitialBookId, setIssueInitialBookId] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error', message: string) => {
      setToast({ type, message });
      window.setTimeout(() => {
        setToast((current) =>
          current?.message === message ? null : current
        );
      }, 4000);
    },
    []
  );

  const loadState = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await fetchLibraryState();
      setLibrary(data);
      setActiveStaffId((prev) =>
        data.staff.some((s) => s.StaffID === prev)
          ? prev
          : data.staff[0]?.StaffID ?? 'S001'
      );
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to connect to library API.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const openIssueModal = (bookId?: string) => {
    setIssueInitialBookId(bookId ?? null);
    setIssueModalOpen(true);
  };

  const handleIssueSubmit = async (payload: {
    BorrowerID: string;
    StaffID: string;
    BookIDs: string[];
    BorrowDate: string;
  }) => {
    const res = await createTransactionApi(payload);
    setLibrary(res.state);
    showToast(
      'success',
      `Issued ${payload.BookIDs.length} book(s) successfully.`
    );
  };

  const handleReturnTransaction = async (
    transactionId: string,
    bookIds?: string[]
  ) => {
    try {
      const res = await returnTransactionApi(
        transactionId,
        bookIds ? { BookIDs: bookIds } : undefined
      );
      setLibrary(res.state);
      showToast(
        'success',
        `Transaction ${transactionId} updated and inventory restored.`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to return book.'
      );
    }
  };

  const handleCreateCategory = async (payload: {
    CategoryID?: string;
    CategoryName: string;
    Description: string;
  }) => {
    const res = await createCategoryApi(payload);
    setLibrary(res.state);
    showToast('success', `Category "${res.category.CategoryName}" added.`);
  };

  const handleUpdateCategory = async (
    categoryId: string,
    payload: { CategoryName?: string; Description?: string }
  ) => {
    const res = await updateCategoryApi(categoryId, payload);
    setLibrary(res.state);
    showToast('success', `Category ${categoryId} updated.`);
  };

  const handleCreateBook = async (payload: {
    BookID?: string;
    Title: string;
    Author: string;
    Publisher: string;
    PublicationYear: number;
    CategoryID: string;
    TotalCopies: number;
  }) => {
    const res = await createBookApi(payload);
    setLibrary(res.state);
    showToast('success', `Added "${res.book.Title}" (${res.book.BookID}).`);
  };

  const handleUpdateBook = async (
    bookId: string,
    payload: Partial<{
      Title: string;
      Author: string;
      Publisher: string;
      PublicationYear: number;
      CategoryID: string;
      TotalCopies: number;
    }>
  ) => {
    const res = await updateBookApi(bookId, payload);
    setLibrary(res.state);
    showToast('success', `Updated "${res.book.Title}".`);
  };

  const handleCreateBorrower = async (payload: {
    BorrowerID?: string;
    FirstName: string;
    LastName: string;
    StudentOrFacultyID: string;
    ContactNumber: string;
    AccountStatus: AccountStatus;
  }) => {
    const res = await createBorrowerApi(payload);
    setLibrary(res.state);
    showToast(
      'success',
      `Registered borrower ${res.borrower.FirstName} ${res.borrower.LastName}.`
    );
  };

  const handleUpdateBorrower = async (
    borrowerId: string,
    payload: Partial<{
      FirstName: string;
      LastName: string;
      StudentOrFacultyID: string;
      ContactNumber: string;
      AccountStatus: AccountStatus;
    }>
  ) => {
    const res = await updateBorrowerApi(borrowerId, payload);
    setLibrary(res.state);
    showToast(
      'success',
      `Updated borrower ${res.borrower.FirstName} ${res.borrower.LastName}.`
    );
  };

  const handleCreateStaff = async (payload: {
    StaffID?: string;
    FirstName: string;
    LastName: string;
    Position: string;
    ContactNumber: string;
    Email: string;
  }) => {
    const res = await createStaffApi(payload);
    setLibrary(res.state);
    showToast(
      'success',
      `Added staff ${res.staff.FirstName} ${res.staff.LastName}.`
    );
  };

  const handleResetDemoData = async () => {
    const fresh = await resetLibraryState();
    setLibrary(fresh);
    showToast('success', 'Restored initial USTP sample library dataset.');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex bg-slate-50">
        <div className="hidden lg:block w-64 bg-[#FACC15] border-r border-amber-400/70" />
        <div className="flex-1 p-8 space-y-6">
          <div className="h-10 w-64 rounded-lg bg-slate-200 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !library) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-xl bg-white border border-slate-200 p-6 text-center space-y-4">
          <h1 className="font-display text-lg font-bold text-slate-950">
            Unable to Load Library System
          </h1>
          <p className="text-sm text-slate-600">
            {loadError ?? 'Could not retrieve database state from server.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadState();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const activeStaff =
    library.staff.find((s) => s.StaffID === activeStaffId) ?? library.staff[0];
  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        staffList={library.staff}
        activeStaffId={activeStaffId}
        onSelectStaff={setActiveStaffId}
        overdueCount={library.metrics.overdueLoansCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold text-slate-950 truncate">
                  {meta.title}
                </h1>
                <p className="text-xs text-slate-600 truncate">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-1 sm:flex-initial justify-end">
              <div className="relative hidden md:block w-64 lg:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Quick search books, IDs, borrowers..."
                  aria-label="Quick search"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/70 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => openIssueModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors shadow-xs whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Issue Book
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {library && <LostBooksPanel library={library} onChange={setLibrary} />}
          {activeSection === 'overview' && (
            <OverviewView
              metrics={library.metrics}
              books={library.books}
              categories={library.categories}
              transactions={library.transactions}
              loanPolicy={library.loanPolicy}
              globalSearch={globalSearch}
              onOpenIssueModal={openIssueModal}
              onReturnTransaction={(txId) => handleReturnTransaction(txId)}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'shelves' && (
            <ShelvesView
              categories={library.categories}
              books={library.books}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onInspectCategory={(categoryId) => {
                setCatalogueCategoryFilter(categoryId);
                setActiveSection('catalogue');
              }}
            />
          )}

          {activeSection === 'catalogue' && (
            <CatalogueView
              books={library.books}
              categories={library.categories}
              globalSearch={globalSearch}
              initialCategoryFilter={catalogueCategoryFilter}
              onClearCategoryFilter={() => setCatalogueCategoryFilter('All')}
              onCreateBook={handleCreateBook}
              onUpdateBook={handleUpdateBook}
              onIssueBook={(bookId) => openIssueModal(bookId)}
            />
          )}

          {activeSection === 'ledger' && (
            <LedgerView
              transactions={library.transactions}
              globalSearch={globalSearch}
              onReturnTransaction={handleReturnTransaction}
            />
          )}

          {activeSection === 'issue-return' && (
            <IssueReturnView
              borrowers={library.borrowers}
              books={library.books}
              categories={library.categories}
              transactions={library.transactions}
              activeStaff={activeStaff}
              maxBooksPerBorrower={library.loanPolicy.maxBooksPerBorrower}
              borrowingPeriodDays={library.loanPolicy.borrowingPeriodDays}
              onSubmitIssue={handleIssueSubmit}
              onReturnTransaction={handleReturnTransaction}
            />
          )}

          {activeSection === 'directory' && (
            <DirectoryView
              borrowers={library.borrowers}
              staff={library.staff}
              transactions={library.transactions}
              activeStaffId={activeStaffId}
              maxBooksPerBorrower={library.loanPolicy.maxBooksPerBorrower}
              onSelectActiveStaff={(id) => {
                setActiveStaffId(id);
                showToast('success', `Switched active desk operator to ${id}.`);
              }}
              onCreateBorrower={handleCreateBorrower}
              onUpdateBorrower={handleUpdateBorrower}
              onCreateStaff={handleCreateStaff}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              books={library.books}
              categories={library.categories}
              transactions={library.transactions}
              asOfDate={library.asOfDate}
            />
          )}

          {activeSection === 'blueprint' && (
            <BlueprintView onResetDemoData={handleResetDemoData} />
          )}
        </main>
      </div>

      {/* Issue Book Modal */}
      <IssueBookModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        borrowers={library.borrowers}
        books={library.books}
        categories={library.categories}
        transactions={library.transactions}
        activeStaff={activeStaff}
        initialBookId={issueInitialBookId}
        maxBooksPerBorrower={library.loanPolicy.maxBooksPerBorrower}
        borrowingPeriodDays={library.loanPolicy.borrowingPeriodDays}
        onSubmitIssue={handleIssueSubmit}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-sm font-medium shadow-lg border no-print ${
            toast.type === 'success'
              ? 'bg-slate-950 text-white border-slate-800'
              : 'bg-red-700 text-white border-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

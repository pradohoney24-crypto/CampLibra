import React, { useMemo, useState } from 'react';
import { Pencil, Search, UserCheck, UserPlus, X } from 'lucide-react';
import type {
  AccountStatus,
  Borrower,
  EnrichedTransaction,
  Staff,
} from '../../types/library';
import { getActiveLoanCountByBorrower } from '../../lib/libraryUtils';
import { StatusBadge } from '../StatusBadge';

interface DirectoryViewProps {
  borrowers: Borrower[];
  staff: Staff[];
  transactions: EnrichedTransaction[];
  activeStaffId: string;
  maxBooksPerBorrower: number;
  onSelectActiveStaff: (staffId: string) => void;
  onCreateBorrower: (payload: {
    BorrowerID?: string;
    FirstName: string;
    LastName: string;
    StudentOrFacultyID: string;
    ContactNumber: string;
    AccountStatus: AccountStatus;
  }) => Promise<void>;
  onUpdateBorrower: (
    borrowerId: string,
    payload: Partial<{
      FirstName: string;
      LastName: string;
      StudentOrFacultyID: string;
      ContactNumber: string;
      AccountStatus: AccountStatus;
    }>
  ) => Promise<void>;
  onCreateStaff: (payload: {
    StaffID?: string;
    FirstName: string;
    LastName: string;
    Position: string;
    ContactNumber: string;
    Email: string;
  }) => Promise<void>;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  borrowers,
  staff,
  transactions,
  activeStaffId,
  maxBooksPerBorrower,
  onSelectActiveStaff,
  onCreateBorrower,
  onUpdateBorrower,
  onCreateStaff,
}) => {
  const [tab, setTab] = useState<'borrowers' | 'staff'>('borrowers');
  const [search, setSearch] = useState('');

  // Borrower Modal State
  const [borrowerModalOpen, setBorrowerModalOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);
  const [brId, setBrId] = useState('');
  const [brFirst, setBrFirst] = useState('');
  const [brLast, setBrLast] = useState('');
  const [brSchoolId, setBrSchoolId] = useState('');
  const [brContact, setBrContact] = useState('');
  const [brStatus, setBrStatus] = useState<AccountStatus>('Active');
  const [brError, setBrError] = useState<string | null>(null);
  const [brSaving, setBrSaving] = useState(false);

  // Staff Modal State
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [stId, setStId] = useState('');
  const [stFirst, setStFirst] = useState('');
  const [stLast, setStLast] = useState('');
  const [stPosition, setStPosition] = useState('Librarian');
  const [stContact, setStContact] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stError, setStError] = useState<string | null>(null);
  const [stSaving, setStSaving] = useState(false);

  const activeLoanCounts = useMemo(
    () => getActiveLoanCountByBorrower(transactions),
    [transactions]
  );

  const staffTxCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      counts.set(tx.StaffID, (counts.get(tx.StaffID) ?? 0) + 1);
    }
    return counts;
  }, [transactions]);

  const filteredBorrowers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return borrowers.filter(
      (b) =>
        !q ||
        b.BorrowerID.toLowerCase().includes(q) ||
        `${b.FirstName} ${b.LastName}`.toLowerCase().includes(q) ||
        b.StudentOrFacultyID.toLowerCase().includes(q) ||
        b.ContactNumber.toLowerCase().includes(q)
    );
  }, [borrowers, search]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter(
      (s) =>
        !q ||
        s.StaffID.toLowerCase().includes(q) ||
        `${s.FirstName} ${s.LastName}`.toLowerCase().includes(q) ||
        s.Position.toLowerCase().includes(q) ||
        s.Email.toLowerCase().includes(q)
    );
  }, [staff, search]);

  const openAddBorrower = () => {
    setEditingBorrower(null);
    setBrId('');
    setBrFirst('');
    setBrLast('');
    setBrSchoolId('');
    setBrContact('');
    setBrStatus('Active');
    setBrError(null);
    setBorrowerModalOpen(true);
  };

  const openEditBorrower = (b: Borrower) => {
    setEditingBorrower(b);
    setBrId(b.BorrowerID);
    setBrFirst(b.FirstName);
    setBrLast(b.LastName);
    setBrSchoolId(b.StudentOrFacultyID);
    setBrContact(b.ContactNumber);
    setBrStatus(b.AccountStatus);
    setBrError(null);
    setBorrowerModalOpen(true);
  };

  const handleSaveBorrower = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrError(null);
    setBrSaving(true);
    try {
      if (editingBorrower) {
        await onUpdateBorrower(editingBorrower.BorrowerID, {
          FirstName: brFirst,
          LastName: brLast,
          StudentOrFacultyID: brSchoolId,
          ContactNumber: brContact,
          AccountStatus: brStatus,
        });
      } else {
        await onCreateBorrower({
          BorrowerID: brId || undefined,
          FirstName: brFirst,
          LastName: brLast,
          StudentOrFacultyID: brSchoolId,
          ContactNumber: brContact,
          AccountStatus: brStatus,
        });
      }
      setBorrowerModalOpen(false);
    } catch (err) {
      setBrError(err instanceof Error ? err.message : 'Unable to save borrower.');
    } finally {
      setBrSaving(false);
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStError(null);
    setStSaving(true);
    try {
      await onCreateStaff({
        StaffID: stId || undefined,
        FirstName: stFirst,
        LastName: stLast,
        Position: stPosition,
        ContactNumber: stContact,
        Email: stEmail,
      });
      setStaffModalOpen(false);
      setStId('');
      setStFirst('');
      setStLast('');
      setStContact('');
      setStEmail('');
    } catch (err) {
      setStError(err instanceof Error ? err.message : 'Unable to add staff.');
    } finally {
      setStSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 p-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('borrowers')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
              tab === 'borrowers'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Borrowers ({borrowers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('staff')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums ${
              tab === 'staff'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Library Staff ({staff.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'borrowers'
                  ? 'Search borrower ID, name, STU ID...'
                  : 'Search staff ID, name, email...'
              }
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {tab === 'borrowers' ? (
            <button
              type="button"
              onClick={openAddBorrower}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              Register Borrower
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStError(null);
                setStaffModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              Add Staff
            </button>
          )}
        </div>
      </div>

      {tab === 'borrowers' ? (
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Borrower ID</th>
                  <th className="py-3 px-3">Full Name</th>
                  <th className="py-3 px-3">Student / Faculty ID</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Registered</th>
                  <th className="py-3 px-3 text-right">Active Loans</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBorrowers.map((b) => {
                  const activeCount = activeLoanCounts.get(b.BorrowerID) ?? 0;
                  return (
                    <tr
                      key={b.BorrowerID}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {b.BorrowerID}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-950 whitespace-nowrap">
                        {b.FirstName} {b.LastName}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {b.StudentOrFacultyID}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {b.ContactNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {b.DateRegistered}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap">
                        {activeCount} / {maxBooksPerBorrower}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={b.AccountStatus} />
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditBorrower(b)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBorrower(b.BorrowerID, {
                                AccountStatus:
                                  b.AccountStatus === 'Active'
                                    ? 'Inactive'
                                    : 'Active',
                              })
                            }
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            {b.AccountStatus === 'Active'
                              ? 'Deactivate'
                              : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Staff ID</th>
                  <th className="py-3 px-3">Full Name</th>
                  <th className="py-3 px-3">Position</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3 text-right">Processed</th>
                  <th className="py-3 pl-3 pr-5 text-right">Desk Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStaff.map((s) => {
                  const isCurrent = s.StaffID === activeStaffId;
                  return (
                    <tr
                      key={s.StaffID}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {s.StaffID}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-950 whitespace-nowrap">
                        {s.FirstName} {s.LastName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        {s.Position}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {s.ContactNumber}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        {s.Email}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {staffTxCounts.get(s.StaffID) ?? 0}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-semibold text-slate-900">
                            <UserCheck className="h-3.5 w-3.5" />
                            Active Operator
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectActiveStaff(s.StaffID)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            Set Active
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Borrower Modal */}
      {borrowerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-display text-base font-bold text-slate-950">
                {editingBorrower
                  ? `Edit Borrower ${editingBorrower.BorrowerID}`
                  : 'Register New Borrower'}
              </h3>
              <button
                type="button"
                onClick={() => setBorrowerModalOpen(false)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBorrower} className="p-5 space-y-4">
              {brError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {brError}
                </div>
              )}
              {!editingBorrower && (
                <div>
                  <label
                    htmlFor="br-id"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Borrower ID (optional)
                  </label>
                  <input
                    id="br-id"
                    type="text"
                    value={brId}
                    onChange={(e) => setBrId(e.target.value)}
                    placeholder="Auto (e.g. BR011)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="br-first"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    First Name
                  </label>
                  <input
                    id="br-first"
                    type="text"
                    required
                    value={brFirst}
                    onChange={(e) => setBrFirst(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="br-last"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Last Name
                  </label>
                  <input
                    id="br-last"
                    type="text"
                    required
                    value={brLast}
                    onChange={(e) => setBrLast(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="br-school"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Student / Faculty ID
                  </label>
                  <input
                    id="br-school"
                    type="text"
                    required
                    value={brSchoolId}
                    onChange={(e) => setBrSchoolId(e.target.value)}
                    placeholder="e.g. STU011"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="br-contact"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Contact Number
                  </label>
                  <input
                    id="br-contact"
                    type="text"
                    required
                    value={brContact}
                    onChange={(e) => setBrContact(e.target.value)}
                    placeholder="9170000011"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="br-status"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Account Status
                </label>
                <select
                  id="br-status"
                  value={brStatus}
                  onChange={(e) => setBrStatus(e.target.value as AccountStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="Active">Active (Allowed to borrow)</option>
                  <option value="Inactive">Inactive (Borrowing suspended)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBorrowerModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={brSaving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {brSaving ? 'Saving...' : 'Save Borrower'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Staff Modal */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-display text-base font-bold text-slate-950">
                Add Library Staff Member
              </h3>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaff} className="p-5 space-y-4">
              {stError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {stError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="st-id"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Staff ID (optional)
                  </label>
                  <input
                    id="st-id"
                    type="text"
                    value={stId}
                    onChange={(e) => setStId(e.target.value)}
                    placeholder="Auto (e.g. S011)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-pos"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Position
                  </label>
                  <select
                    id="st-pos"
                    value={stPosition}
                    onChange={(e) => setStPosition(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="Librarian">Librarian</option>
                    <option value="Library Assistant">Library Assistant</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="st-first"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    First Name
                  </label>
                  <input
                    id="st-first"
                    type="text"
                    required
                    value={stFirst}
                    onChange={(e) => setStFirst(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-last"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Last Name
                  </label>
                  <input
                    id="st-last"
                    type="text"
                    required
                    value={stLast}
                    onChange={(e) => setStLast(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="st-contact"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Office Contact Number
                </label>
                <input
                  id="st-contact"
                  type="text"
                  required
                  value={stContact}
                  onChange={(e) => setStContact(e.target.value)}
                  placeholder="9270000011"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="st-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Work Email
                </label>
                <input
                  id="st-email"
                  type="email"
                  required
                  value={stEmail}
                  onChange={(e) => setStEmail(e.target.value)}
                  placeholder="name@library.edu"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={stSaving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {stSaving ? 'Adding...' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

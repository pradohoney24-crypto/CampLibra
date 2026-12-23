import React, { useState } from 'react';
import { Database, RefreshCw, ShieldCheck } from 'lucide-react';

interface BlueprintViewProps {
  onResetDemoData: () => Promise<void>;
}

const BUSINESS_RULES = [
  'Each borrower must have a unique Borrower ID and full name registered in the system.',
  'A borrower may borrow zero or more books at a time.',
  'Each book has a unique Book ID, title, author, category, and publication year.',
  'A book may be available or currently borrowed; it cannot be borrowed by more than one borrower at a time when no copies remain.',
  'A borrowing transaction is linked to exactly one borrower and one or more books.',
  'Each transaction records: Transaction ID, Borrower ID, Staff ID, Borrow Date, Due Date, Return Date, and Return Status.',
  'A maximum of 5 books may be borrowed by one borrower at any time.',
  'The borrowing period is 14 calendar days from the borrow date.',
  'Only registered and active borrowers are allowed to borrow books.',
  'Inventory records are updated automatically when a book is borrowed or returned.',
];

const RELATIONAL_SCHEMA = [
  {
    entity: 'CATEGORY',
    attributes: 'CategoryID (PK), CategoryName, Description',
  },
  {
    entity: 'BOOK',
    attributes:
      'BookID (PK), Title, Author, Publisher, PublicationYear, CategoryID (FK), TotalCopies, AvailableCopies, Status',
  },
  {
    entity: 'BORROWER',
    attributes:
      'BorrowerID (PK), FirstName, LastName, StudentOrFacultyID, ContactNumber, DateRegistered, AccountStatus',
  },
  {
    entity: 'STAFF',
    attributes:
      'StaffID (PK), FirstName, LastName, Position, ContactNumber, Email',
  },
  {
    entity: 'BORROW_TRANSACTION',
    attributes:
      'TransactionID (PK), BorrowerID (FK), StaffID (FK), BorrowDate, DueDate, ReturnDate, TransactionStatus',
  },
  {
    entity: 'TRANSACTION_DETAIL',
    attributes:
      'TransactionID (PK, FK), BookID (PK, FK), Quantity, ReturnDate',
  },
];

export const BlueprintView: React.FC<BlueprintViewProps> = ({
  onResetDemoData,
}) => {
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDemoData();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Proposal Attribution */}
      <section className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-amber-700">
            USTP Department of Information Technology · Fundamentals of Database Systems
          </p>
          <h2 className="font-display text-lg font-bold text-slate-950">
            Campus Library Book Borrowing & Inventory Management System
          </h2>
          <p className="text-sm text-slate-600">
            Group 7: Prado, Honey Rose G. · Tubal, Chein Claire G. · Paulmitan,
            Emmanuel Jr. L. · Chabit, Sheena Louie M. · Nioceña, Willard M. |
            Instructor: Cyfred Odarve
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Restoring Seed Data...' : 'Restore Sample Dataset'}
        </button>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* 10 Business Rules */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-700" />
            <h3 className="font-display text-base font-bold text-slate-950">
              Enforced System Business Rules
            </h3>
          </div>
          <ol className="divide-y divide-slate-100">
            {BUSINESS_RULES.map((rule, index) => (
              <li
                key={rule}
                className="flex items-start gap-3 px-5 py-3 text-sm text-slate-700"
              >
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums mt-0.5 shrink-0">
                  {String(index + 1).padStart(2, '0')}.
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 3NF Relational Schema */}
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
            <Database className="h-4.5 w-4.5 text-slate-700" />
            <h3 className="font-display text-base font-bold text-slate-950">
              Normalized 3NF Relational Schema
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {RELATIONAL_SCHEMA.map((item) => (
              <div key={item.entity} className="px-5 py-3.5 space-y-1">
                <p className="font-mono text-xs font-bold text-slate-900">
                  {item.entity}
                </p>
                <p className="font-mono text-xs text-slate-600 leading-relaxed">
                  {item.attributes}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

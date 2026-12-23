export type BookStatus = 'Available' | 'Borrowed';
export type AccountStatus = 'Active' | 'Inactive';
export type TransactionStatus = 'Borrowed' | 'Returned' | 'Overdue';

export interface Category {
  CategoryID: string;
  CategoryName: string;
  Description: string;
}

export interface Book {
  BookID: string;
  Title: string;
  Author: string;
  Publisher: string;
  PublicationYear: number;
  CategoryID: string;
  TotalCopies: number;
  AvailableCopies: number;
  Status: BookStatus;
}

export interface Borrower {
  BorrowerID: string;
  FirstName: string;
  LastName: string;
  StudentOrFacultyID: string;
  ContactNumber: string;
  DateRegistered: string; // YYYY-MM-DD
  AccountStatus: AccountStatus;
}

export interface Staff {
  StaffID: string;
  FirstName: string;
  LastName: string;
  Position: string;
  ContactNumber: string;
  Email: string;
}

export interface BorrowTransaction {
  TransactionID: string;
  BorrowerID: string;
  StaffID: string;
  BorrowDate: string; // YYYY-MM-DD
  DueDate: string; // YYYY-MM-DD
  ReturnDate: string | null; // YYYY-MM-DD or null
  TransactionStatus: 'Borrowed' | 'Returned';
  LostDate?: string;
  LostSettlement?: 'paid' | 'replaced' | 'found';
  Penalty?: number;
}

export interface TransactionDetail {
  TransactionID: string;
  BookID: string;
  Quantity: number;
  ReturnDate: string | null;
}

export interface EnrichedTransactionDetail extends TransactionDetail {
  BookTitle: string;
  BookAuthor: string;
  CategoryName: string;
}

export interface EnrichedTransaction extends BorrowTransaction {
  ComputedStatus: TransactionStatus;
  DaysOverdue: number;
  BorrowerName: string;
  StudentOrFacultyID: string;
  BorrowerContact: string;
  StaffName: string;
  Details: EnrichedTransactionDetail[];
}

export interface LibraryMetrics {
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  borrowedCopies: number;
  borrowedTitlesCount: number;
  borrowedRatioPercent: number;
  activeBorrowersCount: number;
  totalBorrowersCount: number;
  activeLoansCount: number;
  overdueLoansCount: number;
  returnedLoansCount: number;
}

export interface LibraryStatePayload {
  categories: Category[];
  books: Book[];
  borrowers: Borrower[];
  staff: Staff[];
  transactions: EnrichedTransaction[];
  metrics: LibraryMetrics;
  loanPolicy: {
    borrowingPeriodDays: number;
    maxBooksPerBorrower: number;
  };
  asOfDate: string;
}

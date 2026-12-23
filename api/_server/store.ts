import { openDatabase, readDatabase, writeDatabase } from './db.js';
import type {
  AccountStatus,
  Book,
  BorrowTransaction,
  Borrower,
  Category,
  EnrichedTransaction,
  EnrichedTransactionDetail,
  LibraryMetrics,
  LibraryStatePayload,
  Staff,
  TransactionStatus,
} from '../../src/types/library.js';
import { createInitialSnapshot, type DatabaseSnapshot } from './seed.js';

export const BORROWING_PERIOD_DAYS = 14;
export const MAX_BOOKS_PER_BORROWER = 5;

let memoryStore: DatabaseSnapshot;
let pending: Promise<void> = Promise.resolve();

function cloneSnapshot(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as DatabaseSnapshot;
}

export async function initStore(): Promise<void> {
  memoryStore = await openDatabase();
}

function loadStore(): DatabaseSnapshot {
  return memoryStore;
}

function saveStore(snapshot: DatabaseSnapshot): void {
  memoryStore = snapshot;
  pending = pending.then(() => writeDatabase(snapshot));
}

/** Resolves once changes are in PostgreSQL; on failure, goes back to what the database holds. */
export async function flushStore(): Promise<void> {
  try {
    await pending;
  } catch (error) {
    pending = Promise.resolve();
    memoryStore = (await readDatabase()) ?? memoryStore;
    throw error;
  }
}

export function resetStore(): LibraryStatePayload {
  const fresh = createInitialSnapshot();
  saveStore(fresh);
  return getLibraryState();
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addCalendarDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

function nextId(prefix: string, existingIds: string[], minDigits = 3): string {
  let max = 0;
  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const numeric = Number.parseInt(id.slice(prefix.length), 10);
      if (!Number.isNaN(numeric) && numeric > max) {
        max = numeric;
      }
    }
  }
  return `${prefix}${String(max + 1).padStart(minDigits, '0')}`;
}

function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export class DomainError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function syncBookAvailabilityStatus(book: Book): void {
  if (book.AvailableCopies <= 0) {
    book.AvailableCopies = 0;
    book.Status = 'Borrowed';
  } else {
    if (book.AvailableCopies > book.TotalCopies) {
      book.AvailableCopies = book.TotalCopies;
    }
    book.Status = 'Available';
  }
}

export function getActiveBorrowedQuantityForBorrower(
  db: DatabaseSnapshot,
  borrowerId: string
): number {
  const activeTxIds = new Set(
    db.transactions
      .filter((tx) => tx.BorrowerID === borrowerId && tx.TransactionStatus === 'Borrowed')
      .map((tx) => tx.TransactionID)
  );

  return db.transactionDetails
    .filter((detail) => activeTxIds.has(detail.TransactionID) && !detail.ReturnDate)
    .reduce((sum, detail) => sum + detail.Quantity, 0);
}

export function getLibraryState(): LibraryStatePayload {
  const db = cloneSnapshot(loadStore());
  const today = getTodayIsoDate();

  const categoryMap = new Map(db.categories.map((c) => [c.CategoryID, c]));
  const bookMap = new Map(db.books.map((b) => [b.BookID, b]));
  const borrowerMap = new Map(db.borrowers.map((br) => [br.BorrowerID, br]));
  const staffMap = new Map(db.staff.map((s) => [s.StaffID, s]));

  const enrichedTransactions: EnrichedTransaction[] = db.transactions
    .map((tx) => {
      const borrower = borrowerMap.get(tx.BorrowerID);
      const staffMember = staffMap.get(tx.StaffID);
      const details: EnrichedTransactionDetail[] = db.transactionDetails
        .filter((d) => d.TransactionID === tx.TransactionID)
        .map((d) => {
          const book = bookMap.get(d.BookID);
          const category = book ? categoryMap.get(book.CategoryID) : undefined;
          return {
            ...d,
            BookTitle: book?.Title ?? d.BookID,
            BookAuthor: book?.Author ?? 'Unknown',
            CategoryName: category?.CategoryName ?? 'General',
          };
        });

      let computedStatus: TransactionStatus = tx.TransactionStatus;
      let daysOverdue = 0;

      if (tx.TransactionStatus === 'Borrowed') {
        const overdueDays = diffDays(tx.DueDate, tx.LostDate ?? today);
        if (overdueDays > 0) {
          computedStatus = 'Overdue';
          daysOverdue = overdueDays;
        }
      }

      return {
        ...tx,
        ComputedStatus: computedStatus,
        DaysOverdue: daysOverdue,
        BorrowerName: borrower
          ? `${borrower.FirstName} ${borrower.LastName}`
          : tx.BorrowerID,
        StudentOrFacultyID: borrower?.StudentOrFacultyID ?? '',
        BorrowerContact: borrower?.ContactNumber ?? '',
        StaffName: staffMember
          ? `${staffMember.FirstName} ${staffMember.LastName}`
          : tx.StaffID,
        Details: details,
      };
    })
    .sort((a, b) => b.TransactionID.localeCompare(a.TransactionID));

  const totalTitles = db.books.length;
  const totalCopies = db.books.reduce((sum, b) => sum + b.TotalCopies, 0);
  const availableCopies = db.books.reduce((sum, b) => sum + b.AvailableCopies, 0);
  const borrowedCopies = Math.max(0, totalCopies - availableCopies);
  const borrowedTitlesCount = db.books.filter((b) => b.Status === 'Borrowed').length;
  const borrowedRatioPercent =
    totalTitles > 0 ? Math.round((borrowedTitlesCount / totalTitles) * 100) : 0;

  const activeBorrowersCount = db.borrowers.filter(
    (br) => br.AccountStatus === 'Active'
  ).length;

  const activeLoansCount = enrichedTransactions.filter(
    (tx) => tx.TransactionStatus === 'Borrowed'
  ).length;
  const overdueLoansCount = enrichedTransactions.filter(
    (tx) => tx.ComputedStatus === 'Overdue'
  ).length;
  const returnedLoansCount = enrichedTransactions.filter(
    (tx) => tx.TransactionStatus === 'Returned'
  ).length;

  const metrics: LibraryMetrics = {
    totalTitles,
    totalCopies,
    availableCopies,
    borrowedCopies,
    borrowedTitlesCount,
    borrowedRatioPercent,
    activeBorrowersCount,
    totalBorrowersCount: db.borrowers.length,
    activeLoansCount,
    overdueLoansCount,
    returnedLoansCount,
  };

  return {
    categories: db.categories,
    books: db.books,
    borrowers: db.borrowers,
    staff: db.staff,
    transactions: enrichedTransactions,
    metrics,
    loanPolicy: {
      borrowingPeriodDays: BORROWING_PERIOD_DAYS,
      maxBooksPerBorrower: MAX_BOOKS_PER_BORROWER,
    },
    asOfDate: today,
  };
}

export function createCategory(input: {
  CategoryID?: string;
  CategoryName: string;
  Description: string;
}): Category {
  const db = cloneSnapshot(loadStore());
  const name = (input.CategoryName ?? '').trim();
  const description = (input.Description ?? '').trim();

  if (!name) {
    throw new DomainError('Category name is required.');
  }

  const requestedId = input.CategoryID?.trim().toUpperCase();
  const categoryId =
    requestedId ||
    nextId(
      'C',
      db.categories.map((c) => c.CategoryID)
    );

  if (db.categories.some((c) => c.CategoryID === categoryId)) {
    throw new DomainError(`Category ID ${categoryId} already exists.`, 409);
  }
  if (
    db.categories.some((c) => c.CategoryName.toLowerCase() === name.toLowerCase())
  ) {
    throw new DomainError(`Category "${name}" already exists.`, 409);
  }

  const created: Category = {
    CategoryID: categoryId,
    CategoryName: name,
    Description: description || `${name} books and materials`,
  };
  db.categories.push(created);
  saveStore(db);
  return created;
}

export function updateCategory(
  categoryId: string,
  input: { CategoryName?: string; Description?: string }
): Category {
  const db = cloneSnapshot(loadStore());
  const category = db.categories.find((c) => c.CategoryID === categoryId);
  if (!category) {
    throw new DomainError(`Category ${categoryId} not found.`, 404);
  }

  if (input.CategoryName !== undefined) {
    const trimmed = input.CategoryName.trim();
    if (!trimmed) {
      throw new DomainError('Category name cannot be empty.');
    }
    category.CategoryName = trimmed;
  }
  if (input.Description !== undefined) {
    category.Description = input.Description.trim();
  }

  saveStore(db);
  return category;
}

export function createBook(input: {
  BookID?: string;
  Title: string;
  Author: string;
  Publisher: string;
  PublicationYear: number;
  CategoryID: string;
  TotalCopies: number;
}): Book {
  const db = cloneSnapshot(loadStore());
  const title = (input.Title ?? '').trim();
  const author = (input.Author ?? '').trim();
  const publisher = (input.Publisher ?? '').trim();
  const year = Number(input.PublicationYear);
  const totalCopies = Number(input.TotalCopies);

  if (!title || !author || !publisher) {
    throw new DomainError('Title, author, and publisher are required.');
  }
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new DomainError('Publication year must be a valid 4-digit year.');
  }
  if (!Number.isInteger(totalCopies) || totalCopies < 1 || totalCopies > 500) {
    throw new DomainError('Total copies must be between 1 and 500.');
  }
  if (!db.categories.some((c) => c.CategoryID === input.CategoryID)) {
    throw new DomainError('Selected category does not exist.');
  }

  const requestedId = input.BookID?.trim().toUpperCase();
  const bookId =
    requestedId ||
    nextId(
      'B',
      db.books.map((b) => b.BookID)
    );

  if (db.books.some((b) => b.BookID === bookId)) {
    throw new DomainError(`Book ID ${bookId} already exists.`, 409);
  }

  const created: Book = {
    BookID: bookId,
    Title: title,
    Author: author,
    Publisher: publisher,
    PublicationYear: year,
    CategoryID: input.CategoryID,
    TotalCopies: totalCopies,
    AvailableCopies: totalCopies,
    Status: 'Available',
  };

  db.books.push(created);
  saveStore(db);
  return created;
}

export function updateBook(
  bookId: string,
  input: Partial<{
    Title: string;
    Author: string;
    Publisher: string;
    PublicationYear: number;
    CategoryID: string;
    TotalCopies: number;
  }>
): Book {
  const db = cloneSnapshot(loadStore());
  const book = db.books.find((b) => b.BookID === bookId);
  if (!book) {
    throw new DomainError(`Book ${bookId} not found.`, 404);
  }

  const currentlyCheckedOut = Math.max(0, book.TotalCopies - book.AvailableCopies);

  if (input.Title !== undefined) {
    const val = input.Title.trim();
    if (!val) throw new DomainError('Title cannot be empty.');
    book.Title = val;
  }
  if (input.Author !== undefined) {
    const val = input.Author.trim();
    if (!val) throw new DomainError('Author cannot be empty.');
    book.Author = val;
  }
  if (input.Publisher !== undefined) {
    const val = input.Publisher.trim();
    if (!val) throw new DomainError('Publisher cannot be empty.');
    book.Publisher = val;
  }
  if (input.PublicationYear !== undefined) {
    const year = Number(input.PublicationYear);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      throw new DomainError('Publication year must be a valid 4-digit year.');
    }
    book.PublicationYear = year;
  }
  if (input.CategoryID !== undefined) {
    if (!db.categories.some((c) => c.CategoryID === input.CategoryID)) {
      throw new DomainError('Selected category does not exist.');
    }
    book.CategoryID = input.CategoryID;
  }
  if (input.TotalCopies !== undefined) {
    const nextTotal = Number(input.TotalCopies);
    if (!Number.isInteger(nextTotal) || nextTotal < currentlyCheckedOut) {
      throw new DomainError(
        `Total copies cannot be less than currently borrowed copies (${currentlyCheckedOut}).`
      );
    }
    book.TotalCopies = nextTotal;
    book.AvailableCopies = nextTotal - currentlyCheckedOut;
    syncBookAvailabilityStatus(book);
  }

  saveStore(db);
  return book;
}

export function createBorrower(input: {
  BorrowerID?: string;
  FirstName: string;
  LastName: string;
  StudentOrFacultyID: string;
  ContactNumber: string;
  AccountStatus?: AccountStatus;
}): Borrower {
  const db = cloneSnapshot(loadStore());
  const firstName = (input.FirstName ?? '').trim();
  const lastName = (input.LastName ?? '').trim();
  const studentOrFacultyId = (input.StudentOrFacultyID ?? '').trim().toUpperCase();
  const contactNumber = (input.ContactNumber ?? '').trim();

  if (!firstName || !lastName || !studentOrFacultyId || !contactNumber) {
    throw new DomainError(
      'First name, last name, Student/Faculty ID, and contact number are required.'
    );
  }

  if (
    db.borrowers.some(
      (b) => b.StudentOrFacultyID.toUpperCase() === studentOrFacultyId
    )
  ) {
    throw new DomainError(
      `Student/Faculty ID ${studentOrFacultyId} is already registered.`,
      409
    );
  }

  const requestedId = input.BorrowerID?.trim().toUpperCase();
  const borrowerId =
    requestedId ||
    nextId(
      'BR',
      db.borrowers.map((b) => b.BorrowerID)
    );

  if (db.borrowers.some((b) => b.BorrowerID === borrowerId)) {
    throw new DomainError(`Borrower ID ${borrowerId} already exists.`, 409);
  }

  const created: Borrower = {
    BorrowerID: borrowerId,
    FirstName: firstName,
    LastName: lastName,
    StudentOrFacultyID: studentOrFacultyId,
    ContactNumber: contactNumber,
    DateRegistered: getTodayIsoDate(),
    AccountStatus: input.AccountStatus === 'Inactive' ? 'Inactive' : 'Active',
  };

  db.borrowers.push(created);
  saveStore(db);
  return created;
}

export function updateBorrower(
  borrowerId: string,
  input: Partial<{
    FirstName: string;
    LastName: string;
    StudentOrFacultyID: string;
    ContactNumber: string;
    AccountStatus: AccountStatus;
  }>
): Borrower {
  const db = cloneSnapshot(loadStore());
  const borrower = db.borrowers.find((b) => b.BorrowerID === borrowerId);
  if (!borrower) {
    throw new DomainError(`Borrower ${borrowerId} not found.`, 404);
  }

  if (input.FirstName !== undefined) {
    const val = input.FirstName.trim();
    if (!val) throw new DomainError('First name cannot be empty.');
    borrower.FirstName = val;
  }
  if (input.LastName !== undefined) {
    const val = input.LastName.trim();
    if (!val) throw new DomainError('Last name cannot be empty.');
    borrower.LastName = val;
  }
  if (input.StudentOrFacultyID !== undefined) {
    const val = input.StudentOrFacultyID.trim().toUpperCase();
    if (!val) throw new DomainError('Student/Faculty ID cannot be empty.');
    if (
      db.borrowers.some(
        (b) =>
          b.BorrowerID !== borrowerId &&
          b.StudentOrFacultyID.toUpperCase() === val
      )
    ) {
      throw new DomainError(
        `Student/Faculty ID ${val} belongs to another borrower.`,
        409
      );
    }
    borrower.StudentOrFacultyID = val;
  }
  if (input.ContactNumber !== undefined) {
    const val = input.ContactNumber.trim();
    if (!val) throw new DomainError('Contact number cannot be empty.');
    borrower.ContactNumber = val;
  }
  if (input.AccountStatus !== undefined) {
    if (input.AccountStatus !== 'Active' && input.AccountStatus !== 'Inactive') {
      throw new DomainError('Account status must be Active or Inactive.');
    }
    borrower.AccountStatus = input.AccountStatus;
  }

  saveStore(db);
  return borrower;
}

export function createStaff(input: {
  StaffID?: string;
  FirstName: string;
  LastName: string;
  Position: string;
  ContactNumber: string;
  Email: string;
}): Staff {
  const db = cloneSnapshot(loadStore());
  const firstName = (input.FirstName ?? '').trim();
  const lastName = (input.LastName ?? '').trim();
  const position = (input.Position ?? '').trim();
  const contactNumber = (input.ContactNumber ?? '').trim();
  const email = (input.Email ?? '').trim().toLowerCase();

  if (!firstName || !lastName || !position || !contactNumber || !email) {
    throw new DomainError('All staff profile fields are required.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError('Please provide a valid staff email address.');
  }

  const requestedId = input.StaffID?.trim().toUpperCase();
  const staffId =
    requestedId ||
    nextId(
      'S',
      db.staff.map((s) => s.StaffID)
    );

  if (db.staff.some((s) => s.StaffID === staffId)) {
    throw new DomainError(`Staff ID ${staffId} already exists.`, 409);
  }

  const created: Staff = {
    StaffID: staffId,
    FirstName: firstName,
    LastName: lastName,
    Position: position,
    ContactNumber: contactNumber,
    Email: email,
  };

  db.staff.push(created);
  saveStore(db);
  return created;
}

export function createBorrowTransaction(input: {
  BorrowerID: string;
  StaffID: string;
  BookIDs: string[];
  BorrowDate?: string;
}): { transaction: BorrowTransaction; state: LibraryStatePayload } {
  const db = cloneSnapshot(loadStore());

  // Rule 1 & Rule 9: Registered and Active borrower required
  const borrower = db.borrowers.find((b) => b.BorrowerID === input.BorrowerID);
  if (!borrower) {
    throw new DomainError('Selected borrower is not registered in the system.', 404);
  }
  if (borrower.AccountStatus !== 'Active') {
    throw new DomainError(
      `Borrower ${borrower.FirstName} ${borrower.LastName} (${borrower.BorrowerID}) is Inactive and cannot borrow books (Rule 9).`,
      403
    );
  }

  if (db.transactions.some((t) => t.BorrowerID === borrower.BorrowerID && t.LostDate && !t.LostSettlement)) {
    throw new DomainError('This borrower has an unsettled lost book and cannot borrow yet.', 403);
  }

  // Staff validation
  const staffMember = db.staff.find((s) => s.StaffID === input.StaffID);
  if (!staffMember) {
    throw new DomainError('Recording staff member not found.', 404);
  }

  // Rule 5: Linked to one borrower and one or more books
  const uniqueBookIds = Array.from(
    new Set((input.BookIDs ?? []).map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueBookIds.length === 0) {
    throw new DomainError('Select at least one available book to issue (Rule 5).');
  }

  // Rule 7: Max 5 books borrowed by one borrower at any time
  const activeCount = getActiveBorrowedQuantityForBorrower(db, borrower.BorrowerID);
  if (activeCount + uniqueBookIds.length > MAX_BOOKS_PER_BORROWER) {
    throw new DomainError(
      `Borrow limit exceeded: ${borrower.FirstName} ${borrower.LastName} currently has ${activeCount} book(s) out. Maximum allowed is ${MAX_BOOKS_PER_BORROWER} books (Rule 7).`,
      409
    );
  }

  // Rule 4: Verify each book exists and is currently Available
  const selectedBooks: Book[] = [];
  for (const bookId of uniqueBookIds) {
    const book = db.books.find((b) => b.BookID === bookId);
    if (!book) {
      throw new DomainError(`Book ${bookId} not found.`, 404);
    }
    if (book.AvailableCopies < 1 || book.Status !== 'Available') {
      throw new DomainError(
        `"${book.Title}" (${book.BookID}) is currently borrowed and unavailable (Rule 4).`,
        409
      );
    }
    selectedBooks.push(book);
  }

  // Rule 8: 14 calendar days from borrow date
  const borrowDate =
    input.BorrowDate && isValidIsoDate(input.BorrowDate)
      ? input.BorrowDate
      : getTodayIsoDate();
  const dueDate = addCalendarDays(borrowDate, BORROWING_PERIOD_DAYS);

  const transactionId = nextId(
    'T',
    db.transactions.map((t) => t.TransactionID)
  );

  const transaction: BorrowTransaction = {
    TransactionID: transactionId,
    BorrowerID: borrower.BorrowerID,
    StaffID: staffMember.StaffID,
    BorrowDate: borrowDate,
    DueDate: dueDate,
    ReturnDate: null,
    TransactionStatus: 'Borrowed',
  };

  db.transactions.push(transaction);

  // Rule 10: Automatically update inventory records
  for (const book of selectedBooks) {
    db.transactionDetails.push({
      TransactionID: transactionId,
      BookID: book.BookID,
      Quantity: 1,
      ReturnDate: null,
    });
    book.AvailableCopies = Math.max(0, book.AvailableCopies - 1);
    syncBookAvailabilityStatus(book);
  }

  saveStore(db);
  return { transaction, state: getLibraryState() };
}

export function returnBorrowTransaction(
  transactionId: string,
  input?: { BookIDs?: string[]; ReturnDate?: string }
): LibraryStatePayload {
  const db = cloneSnapshot(loadStore());
  const tx = db.transactions.find((t) => t.TransactionID === transactionId);
  if (!tx) {
    throw new DomainError(`Transaction ${transactionId} not found.`, 404);
  }
  if (tx.TransactionStatus === 'Returned') {
    throw new DomainError(`Transaction ${transactionId} is already fully returned.`, 409);
  }

  if (tx.LostDate && !tx.LostSettlement) {
    throw new DomainError('This loan is marked lost. Settle it in the Lost books panel.', 409);
  }

  const returnDate =
    input?.ReturnDate && isValidIsoDate(input.ReturnDate)
      ? input.ReturnDate
      : getTodayIsoDate();

  const details = db.transactionDetails.filter(
    (d) => d.TransactionID === transactionId && !d.ReturnDate
  );

  if (details.length === 0) {
    tx.TransactionStatus = 'Returned';
    tx.ReturnDate = returnDate;
    saveStore(db);
    return getLibraryState();
  }

  const targetBookIds =
    input?.BookIDs && input.BookIDs.length > 0
      ? new Set(input.BookIDs)
      : new Set(details.map((d) => d.BookID));

  let returnedAny = false;
  for (const detail of details) {
    if (targetBookIds.has(detail.BookID)) {
      detail.ReturnDate = returnDate;
      const book = db.books.find((b) => b.BookID === detail.BookID);
      if (book) {
        book.AvailableCopies = Math.min(
          book.TotalCopies,
          book.AvailableCopies + detail.Quantity
        );
        syncBookAvailabilityStatus(book);
      }
      returnedAny = true;
    }
  }

  if (!returnedAny) {
    throw new DomainError('No matching unreturned books specified for this transaction.');
  }

  const remainingUnreturned = db.transactionDetails.some(
    (d) => d.TransactionID === transactionId && !d.ReturnDate
  );

  if (!remainingUnreturned) {
    tx.TransactionStatus = 'Returned';
    tx.ReturnDate = returnDate;
  }

  saveStore(db);
  return getLibraryState();
}

export const LATE_FINE_PER_DAY = 5;
export const PROCESSING_FEE = 100;

export function reportLost(transactionId: string): LibraryStatePayload {
  const db = cloneSnapshot(loadStore());
  const tx = db.transactions.find((t) => t.TransactionID === transactionId);
  if (!tx || tx.TransactionStatus !== 'Borrowed' || tx.LostDate) {
    throw new DomainError('Only an active loan can be reported lost.', 409);
  }
  tx.LostDate = getTodayIsoDate();
  saveStore(db);
  return getLibraryState();
}

export function settleLost(
  transactionId: string,
  input: { option?: string; bookPrice?: number }
): LibraryStatePayload {
  const db = cloneSnapshot(loadStore());
  const tx = db.transactions.find((t) => t.TransactionID === transactionId);
  if (!tx?.LostDate || tx.LostSettlement) {
    throw new DomainError('This loan has no unsettled lost book.', 409);
  }
  const option = input.option;
  if (option !== 'paid' && option !== 'replaced' && option !== 'found') {
    throw new DomainError('Choose a valid option.');
  }
  const price = Number(input.bookPrice);
  if (option === 'paid' && !(price > 0)) {
    throw new DomainError('Enter the total price of the lost book(s).');
  }
  const late = Math.max(0, diffDays(tx.DueDate, tx.LostDate)) * LATE_FINE_PER_DAY;
  tx.Penalty = late + (option === 'found' ? 0 : PROCESSING_FEE) + (option === 'paid' ? price : 0);
  tx.LostSettlement = option;
  tx.TransactionStatus = 'Returned';
  tx.ReturnDate = getTodayIsoDate();
  for (const d of db.transactionDetails) {
    if (d.TransactionID !== transactionId || d.ReturnDate) continue;
    d.ReturnDate = tx.ReturnDate;
    const book = db.books.find((b) => b.BookID === d.BookID);
    if (!book) continue;
    if (option === 'paid') book.TotalCopies -= d.Quantity;
    else book.AvailableCopies += d.Quantity;
    syncBookAvailabilityStatus(book);
  }
  saveStore(db);
  return getLibraryState();
}

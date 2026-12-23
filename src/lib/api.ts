import type {
  AccountStatus,
  Book,
  Borrower,
  Category,
  LibraryStatePayload,
  Staff,
} from '../types/library';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export function fetchLibraryState(): Promise<LibraryStatePayload> {
  return requestJson<LibraryStatePayload>('/api/state');
}

export function resetLibraryState(): Promise<LibraryStatePayload> {
  return requestJson<LibraryStatePayload>('/api/reset', { method: 'POST' });
}

export async function createCategoryApi(payload: {
  CategoryID?: string;
  CategoryName: string;
  Description: string;
}): Promise<{ category: Category; state: LibraryStatePayload }> {
  return requestJson('/api/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCategoryApi(
  categoryId: string,
  payload: { CategoryName?: string; Description?: string }
): Promise<{ category: Category; state: LibraryStatePayload }> {
  return requestJson(`/api/categories/${encodeURIComponent(categoryId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createBookApi(payload: {
  BookID?: string;
  Title: string;
  Author: string;
  Publisher: string;
  PublicationYear: number;
  CategoryID: string;
  TotalCopies: number;
}): Promise<{ book: Book; state: LibraryStatePayload }> {
  return requestJson('/api/books', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBookApi(
  bookId: string,
  payload: Partial<{
    Title: string;
    Author: string;
    Publisher: string;
    PublicationYear: number;
    CategoryID: string;
    TotalCopies: number;
  }>
): Promise<{ book: Book; state: LibraryStatePayload }> {
  return requestJson(`/api/books/${encodeURIComponent(bookId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createBorrowerApi(payload: {
  BorrowerID?: string;
  FirstName: string;
  LastName: string;
  StudentOrFacultyID: string;
  ContactNumber: string;
  AccountStatus?: AccountStatus;
}): Promise<{ borrower: Borrower; state: LibraryStatePayload }> {
  return requestJson('/api/borrowers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBorrowerApi(
  borrowerId: string,
  payload: Partial<{
    FirstName: string;
    LastName: string;
    StudentOrFacultyID: string;
    ContactNumber: string;
    AccountStatus: AccountStatus;
  }>
): Promise<{ borrower: Borrower; state: LibraryStatePayload }> {
  return requestJson(`/api/borrowers/${encodeURIComponent(borrowerId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createStaffApi(payload: {
  StaffID?: string;
  FirstName: string;
  LastName: string;
  Position: string;
  ContactNumber: string;
  Email: string;
}): Promise<{ staff: Staff; state: LibraryStatePayload }> {
  return requestJson('/api/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createTransactionApi(payload: {
  BorrowerID: string;
  StaffID: string;
  BookIDs: string[];
  BorrowDate?: string;
}): Promise<{ state: LibraryStatePayload }> {
  return requestJson('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function returnTransactionApi(
  transactionId: string,
  payload?: { BookIDs?: string[]; ReturnDate?: string }
): Promise<{ state: LibraryStatePayload }> {
  return requestJson(
    `/api/transactions/${encodeURIComponent(transactionId)}/return`,
    {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }
  );
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): void {
  const escapeCell = (value: string | number | null | undefined): string => {
    const str = value == null ? '' : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

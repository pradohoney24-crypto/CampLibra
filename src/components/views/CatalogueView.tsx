import React, { useEffect, useMemo, useState } from 'react';
import { BookPlus, Pencil, Search, X } from 'lucide-react';
import type { Book, Category } from '../../types/library';
import { StatusBadge } from '../StatusBadge';

interface CatalogueViewProps {
  books: Book[];
  categories: Category[];
  globalSearch: string;
  initialCategoryFilter?: string;
  onClearCategoryFilter: () => void;
  onCreateBook: (payload: {
    BookID?: string;
    Title: string;
    Author: string;
    Publisher: string;
    PublicationYear: number;
    CategoryID: string;
    TotalCopies: number;
  }) => Promise<void>;
  onUpdateBook: (
    bookId: string,
    payload: Partial<{
      Title: string;
      Author: string;
      Publisher: string;
      PublicationYear: number;
      CategoryID: string;
      TotalCopies: number;
    }>
  ) => Promise<void>;
  onIssueBook: (bookId: string) => void;
}

export const CatalogueView: React.FC<CatalogueViewProps> = ({
  books,
  categories,
  globalSearch,
  initialCategoryFilter = 'All',
  onClearCategoryFilter,
  onCreateBook,
  onUpdateBook,
  onIssueBook,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter);
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Available' | 'Borrowed'
  >('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formBookId, setFormBookId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formPublisher, setFormPublisher] = useState('');
  const [formYear, setFormYear] = useState(2025);
  const [formCategory, setFormCategory] = useState(
    categories[0]?.CategoryID ?? 'C001'
  );
  const [formCopies, setFormCopies] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.CategoryID, c.CategoryName])),
    [categories]
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const catName = categoryMap.get(b.CategoryID) ?? '';
      const matchesCategory =
        categoryFilter === 'All' || b.CategoryID === categoryFilter;
      const matchesStatus =
        statusFilter === 'All' || b.Status === statusFilter;
      const matchesQuery =
        !combinedQuery ||
        b.BookID.toLowerCase().includes(combinedQuery) ||
        b.Title.toLowerCase().includes(combinedQuery) ||
        b.Author.toLowerCase().includes(combinedQuery) ||
        b.Publisher.toLowerCase().includes(combinedQuery) ||
        catName.toLowerCase().includes(combinedQuery);
      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [books, categoryFilter, statusFilter, combinedQuery, categoryMap]);

  const openAddModal = () => {
    setEditingBook(null);
    setFormBookId('');
    setFormTitle('');
    setFormAuthor('');
    setFormPublisher('');
    setFormYear(2026);
    setFormCategory(categories[0]?.CategoryID ?? 'C001');
    setFormCopies(1);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    setFormBookId(book.BookID);
    setFormTitle(book.Title);
    setFormAuthor(book.Author);
    setFormPublisher(book.Publisher);
    setFormYear(book.PublicationYear);
    setFormCategory(book.CategoryID);
    setFormCopies(book.TotalCopies);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editingBook) {
        await onUpdateBook(editingBook.BookID, {
          Title: formTitle,
          Author: formAuthor,
          Publisher: formPublisher,
          PublicationYear: Number(formYear),
          CategoryID: formCategory,
          TotalCopies: Number(formCopies),
        });
      } else {
        await onCreateBook({
          BookID: formBookId || undefined,
          Title: formTitle,
          Author: formAuthor,
          Publisher: formPublisher,
          PublicationYear: Number(formYear),
          CategoryID: formCategory,
          TotalCopies: Number(formCopies),
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save book.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Quick search by Book ID, title, author..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              const val = e.target.value;
              setCategoryFilter(val);
              if (val === 'All') onClearCategoryFilter();
            }}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.CategoryID} value={cat.CategoryID}>
                {cat.CategoryID} · {cat.CategoryName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Available', 'Borrowed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <BookPlus className="h-4 w-4" />
          Add Book
        </button>
      </div>

      {/* Catalogue Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Book ID</th>
                <th className="py-3 px-3">Title & Publisher</th>
                <th className="py-3 px-3">Author</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-right">Year</th>
                <th className="py-3 px-3 text-right">Copies</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredBooks.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No books match your search criteria.
                  </td>
                </tr>
              ) : (
                filteredBooks.map((book) => (
                  <tr
                    key={book.BookID}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {book.BookID}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-950">{book.Title}</p>
                      <p className="text-xs text-slate-500">{book.Publisher}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {book.Author}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {categoryMap.get(book.CategoryID) ?? book.CategoryID}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                      {book.PublicationYear}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-800 whitespace-nowrap">
                      {book.AvailableCopies} / {book.TotalCopies}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={book.Status} />
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={book.Status !== 'Available'}
                          onClick={() => onIssueBook(book.BookID)}
                          className="inline-flex items-center rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                        >
                          Issue
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Book Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-display text-base font-bold text-slate-950">
                {editingBook ? `Edit Book ${editingBook.BookID}` : 'Register New Book'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!editingBook && (
                  <div>
                    <label
                      htmlFor="book-id"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Book ID (optional)
                    </label>
                    <input
                      id="book-id"
                      type="text"
                      value={formBookId}
                      onChange={(e) => setFormBookId(e.target.value)}
                      placeholder="Auto (e.g. B011)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}
                <div className={editingBook ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="book-category"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="book-category"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.CategoryID} value={c.CategoryID}>
                        {c.CategoryID} · {c.CategoryName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="book-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Book Title
                </label>
                <input
                  id="book-title"
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Artificial Intelligence Systems"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="book-author"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Author
                  </label>
                  <input
                    id="book-author"
                    type="text"
                    required
                    value={formAuthor}
                    onChange={(e) => setFormAuthor(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="book-publisher"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Publisher
                  </label>
                  <input
                    id="book-publisher"
                    type="text"
                    required
                    value={formPublisher}
                    onChange={(e) => setFormPublisher(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="book-year"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Publication Year
                  </label>
                  <input
                    id="book-year"
                    type="number"
                    min={1900}
                    max={2100}
                    required
                    value={formYear}
                    onChange={(e) => setFormYear(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="book-copies"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Total Copies
                  </label>
                  <input
                    id="book-copies"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={formCopies}
                    onChange={(e) => setFormCopies(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, X } from 'lucide-react';
import type { Book, Category } from '../../types/library';

interface ShelvesViewProps {
  categories: Category[];
  books: Book[];
  onCreateCategory: (payload: {
    CategoryID?: string;
    CategoryName: string;
    Description: string;
  }) => Promise<void>;
  onUpdateCategory: (
    categoryId: string,
    payload: { CategoryName?: string; Description?: string }
  ) => Promise<void>;
  onInspectCategory: (categoryId: string) => void;
}

export const ShelvesView: React.FC<ShelvesViewProps> = ({
  categories,
  books,
  onCreateCategory,
  onUpdateCategory,
  onInspectCategory,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statsByCategory = useMemo(() => {
    const map = new Map<
      string,
      { titles: number; totalCopies: number; availableCopies: number }
    >();
    for (const c of categories) {
      map.set(c.CategoryID, { titles: 0, totalCopies: 0, availableCopies: 0 });
    }
    for (const b of books) {
      const entry = map.get(b.CategoryID) ?? {
        titles: 0,
        totalCopies: 0,
        availableCopies: 0,
      };
      entry.titles += 1;
      entry.totalCopies += b.TotalCopies;
      entry.availableCopies += b.AvailableCopies;
      map.set(b.CategoryID, entry);
    }
    return map;
  }, [categories, books]);

  const openAdd = () => {
    setEditing(null);
    setCategoryId('');
    setCategoryName('');
    setDescription('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setCategoryId(cat.CategoryID);
    setCategoryName(cat.CategoryName);
    setDescription(cat.Description);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await onUpdateCategory(editing.CategoryID, {
          CategoryName: categoryName,
          Description: description,
        });
      } else {
        await onCreateCategory({
          CategoryID: categoryId || undefined,
          CategoryName: categoryName,
          Description: description,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">
            Shelf Categories ({categories.length})
          </h2>
          <p className="text-sm text-slate-600">
            Each book belongs to one subject category per the relational schema.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const stats = statsByCategory.get(cat.CategoryID) ?? {
            titles: 0,
            totalCopies: 0,
            availableCopies: 0,
          };
          return (
            <div
              key={cat.CategoryID}
              className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-slate-500">
                      {cat.CategoryID}
                    </p>
                    <h3 className="font-display text-base font-bold text-slate-950 mt-0.5">
                      {cat.CategoryName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                    aria-label={`Edit ${cat.CategoryName}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {cat.Description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="text-xs text-slate-600 tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {stats.titles}
                  </span>{' '}
                  title{stats.titles === 1 ? '' : 's'} ·{' '}
                  <span className="font-semibold text-emerald-700">
                    {stats.availableCopies}/{stats.totalCopies}
                  </span>{' '}
                  available
                </div>
                <button
                  type="button"
                  onClick={() => onInspectCategory(cat.CategoryID)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Browse Books
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-display text-base font-bold text-slate-950">
                {editing ? `Edit Category ${editing.CategoryID}` : 'Add New Category'}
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
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {error}
                </div>
              )}
              {!editing && (
                <div>
                  <label
                    htmlFor="cat-id"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category ID (optional — auto-assigned if blank)
                  </label>
                  <input
                    id="cat-id"
                    type="text"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    placeholder="e.g. C011"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label
                  htmlFor="cat-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Category Name
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g. Artificial Intelligence"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="cat-desc"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="cat-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of books in this shelf category"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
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
                  {submitting ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import { useState } from 'react';
import type { LibraryStatePayload } from '../types/library';

export default function LostBooksPanel({ library, onChange }: {
  library: LibraryStatePayload;
  onChange: (state: LibraryStatePayload) => void;
}) {
  const [pick, setPick] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const open = library.transactions.filter((t) => t.TransactionStatus === 'Borrowed');
  const lost = open.filter((t) => t.LostDate);
  const label = (t: (typeof open)[number]) =>
    `${t.TransactionID}: ${t.BorrowerName}, ${t.Details.map((d) => d.BookTitle).join(', ')}`;

  async function send(path: string, body: object = {}) {
    setError('');
    try {
      const res = await fetch(`/api/transactions/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      onChange(data.state);
      setPick('');
      setPrice('');
    } catch {
      setError('Cannot reach the server.');
    }
  }

  const button = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-100';
  const settle = (id: string, option: string, text: string) => (
    <button className={button} onClick={() => {
      if (window.confirm(`${text} for ${id}?`)) send(`${id}/settle`, { option, bookPrice: Number(price) });
    }}>{text}</button>
  );

  return (
    <section className={`mb-6 rounded-xl border p-4 ${lost.length ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-white'}`}>
      <h2 className="font-semibold">{lost.length ? `${lost.length} lost book loan(s) to settle` : 'Lost books'}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <select aria-label="Active loan" className={`${button} max-w-full`} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose an active loan</option>
          {open.filter((t) => !t.LostDate).map((t) => <option key={t.TransactionID} value={t.TransactionID}>{label(t)}</option>)}
        </select>
        <button className={button} disabled={!pick} onClick={() => {
          if (window.confirm(`Report ${pick} as lost?`)) send(`${pick}/lost`);
        }}>Report lost</button>
      </div>
      {lost.map((t) => (
        <div key={t.TransactionID} className="mt-3 border-t border-red-200 pt-3">
          <p className="text-sm">{label(t)}. Late fine: ₱{t.DaysOverdue * 5}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input aria-label="Book price" type="number" min="1" placeholder="Book price (₱)" className={button} value={price} onChange={(e) => setPrice(e.target.value)} />
            {settle(t.TransactionID, 'paid', 'Pay price + ₱100')}
            {settle(t.TransactionID, 'replaced', 'Replace book (₱100)')}
            {settle(t.TransactionID, 'found', 'Book found')}
          </div>
        </div>
      ))}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}

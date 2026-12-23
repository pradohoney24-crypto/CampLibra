import fs from 'node:fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DomainError,
  createBook,
  createBorrowTransaction,
  createBorrower,
  createCategory,
  createStaff,
  flushStore,
  getLibraryState,
  reportLost,
  resetStore,
  settleLost,
  returnBorrowTransaction,
  updateBook,
  updateBorrower,
  updateCategory,
} from './store.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

// reply to a change only after it is saved
app.use((req, res, next) => {
  if (req.method === 'GET') return next();
  const send = res.json.bind(res);
  res.json = (body) => {
    flushStore().then(() => send(body), (error) => {
      console.error(error);
      res.status(500);
      send({ error: 'Could not save to the database. Nothing was changed.' });
    });
    return res;
  };
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'camp-libra-api', runtime: 'node', storage: 'postgresql', database: 'postgresql' });
});

app.get('/api/json', (_req, res) => { const d = JSON.stringify(getLibraryState(), null, 2); fs.writeFileSync('camp-libra.json', d); res.type('json').send(d); });

app.get('/api/state', (_req: Request, res: Response) => {
  res.json(getLibraryState());
});

app.post('/api/reset', (_req: Request, res: Response) => {
  res.json(resetStore());
});

app.post('/api/categories', (req: Request, res: Response) => {
  const category = createCategory(req.body);
  res.status(201).json({ category, state: getLibraryState() });
});

app.patch('/api/categories/:id', (req: Request, res: Response) => {
  const category = updateCategory(req.params.id, req.body);
  res.json({ category, state: getLibraryState() });
});

app.post('/api/books', (req: Request, res: Response) => {
  const book = createBook(req.body);
  res.status(201).json({ book, state: getLibraryState() });
});

app.patch('/api/books/:id', (req: Request, res: Response) => {
  const book = updateBook(req.params.id, req.body);
  res.json({ book, state: getLibraryState() });
});

app.post('/api/borrowers', (req: Request, res: Response) => {
  const borrower = createBorrower(req.body);
  res.status(201).json({ borrower, state: getLibraryState() });
});

app.patch('/api/borrowers/:id', (req: Request, res: Response) => {
  const borrower = updateBorrower(req.params.id, req.body);
  res.json({ borrower, state: getLibraryState() });
});

app.post('/api/staff', (req: Request, res: Response) => {
  const staff = createStaff(req.body);
  res.status(201).json({ staff, state: getLibraryState() });
});

app.post('/api/transactions', (req: Request, res: Response) => {
  const result = createBorrowTransaction(req.body);
  res.status(201).json(result);
});

app.post('/api/transactions/:id/return', (req: Request, res: Response) => {
  const state = returnBorrowTransaction(req.params.id, req.body);
  res.json({ state });
});

app.post('/api/transactions/:id/lost', (req: Request, res: Response) => {
  res.json({ state: reportLost(req.params.id) });
});

app.post('/api/transactions/:id/settle', (req: Request, res: Response) => {
  res.json({ state: settleLost(req.params.id, req.body) });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof DomainError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  const message =
    err instanceof Error ? err.message : 'Unexpected server error.';
  res.status(500).json({ error: message });
});

export default app;


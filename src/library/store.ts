import { Emitter } from "../core/events";
import { normalizePdf } from "../pdf";
import type { Book, BookStatus } from "./types";

const KEY = "city-tracker::library-books";
const uid = () => Math.random().toString(36).slice(2, 10);

export type LibraryEvent =
  | { type: "books-changed"; books: Book[] }
  | { type: "book-updated"; book: Book }
  | { type: "book-removed"; id: string };

export class LibraryStore {
  private books: Book[];
  public events: Emitter<LibraryEvent>;

  constructor() {
    this.events = new Emitter<LibraryEvent>();
    this.books = this.load();
  }

  /* io */
  private load(): Book[] {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    try { return JSON.parse(raw) as Book[]; } catch { return []; }
  }
  private save() {
    localStorage.setItem(KEY, JSON.stringify(this.books));
    this.events.emit({ type: "books-changed", books: this.list() });
  }

  /* derives */
  private deriveStatus(b: Book): BookStatus {
    if (b.pages && (b.pagesRead ?? 0) >= b.pages) return "done";
    if ((b.pagesRead ?? 0) > 0) return "reading";
    return "todo";
  }
  private deriveProgress(b: Book): number {
    if (b.pages && b.pages > 0) {
      const r = Math.min(b.pages, Math.max(0, b.pagesRead ?? 0));
      return Math.round((r / b.pages) * 100);
    }
    return b.progress ?? 0;
  }

  /* queries */
  list(): Book[] {
    const out = this.books.map(b => ({ ...b, status: this.deriveStatus(b), progress: this.deriveProgress(b) }));
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  getById(id: string) { return this.books.find(b => b.id === id) || null; }
  categories(): string[] {
    const set = new Set<string>();
    this.books.forEach(b => { if (b.category) set.add(b.category); });
    return Array.from(set).sort();
  }

  /* mutations (UI) */
  add(p: { title: string; author?: string; category?: string; pages?: number; pdfUrl?: string }): Book {
    const now = Date.now();
    const b: Book = {
      id: uid(),
      title: p.title,
      author: p.author || "",
      category: p.category || "",
      pages: p.pages ?? 0,
      pagesRead: 0,
      pdfUrl: normalizePdf(p.pdfUrl || ""),
      status: "todo",
      progress: 0,
      rereadCount: 0,
      createdAt: now,
      updatedAt: now
    };
    this.books.push(b); this.save();
    this.events.emit({ type: "book-updated", book: b });
    return b;
  }

  /** Ajoute ou met à jour un livre **en respectant l'ID** (vient de Blender). */
  addFromBlender(meta: Partial<Book> & { id: string }): Book {
    const now = Date.now();
    const existing = this.getById(meta.id);
    if (existing) {
      const merged: Book = {
        ...existing,
        ...meta,
        pdfUrl: normalizePdf(meta.pdfUrl || existing.pdfUrl || ""),
        updatedAt: now
      };
      this.replace(existing.id, merged);
      return merged;
    }
    const b: Book = {
      id: meta.id,
      title: meta.title || meta.id,
      author: meta.author || "",
      category: meta.category || "",
      pages: meta.pages ?? 0,
      pagesRead: meta.pagesRead ?? 0,
      pdfUrl: normalizePdf(meta.pdfUrl || ""),
      status: "todo",
      progress: 0,
      rereadCount: 0,
      createdAt: now,
      updatedAt: now
    };
    this.books.push(b); this.save();
    this.events.emit({ type: "book-updated", book: b });
    return b;
  }

  private replace(id: string, newBook: Book) {
    const i = this.books.findIndex(x => x.id === id);
    if (i >= 0) this.books[i] = newBook;
    this.save();
    this.events.emit({ type: "book-updated", book: newBook });
  }

  update(id: string, patch: Partial<Book>): Book | null {
    const i = this.books.findIndex(x => x.id === id);
    if (i < 0) return null;
    const nb = { ...this.books[i], ...patch, updatedAt: Date.now() };
    this.books[i] = nb; this.save();
    this.events.emit({ type: "book-updated", book: nb });
    return nb;
  }

  remove(id: string) {
    this.books = this.books.filter(b => b.id !== id);
    this.save();
    this.events.emit({ type: "book-removed", id });
  }

  addPages(id: string, delta: number): Book | null {
    const b = this.books.find(x => x.id === id); if (!b) return null;
    const total = b.pages ?? 0;
    const next = Math.max(0, (b.pagesRead ?? 0) + Math.max(0, Math.floor(delta)));
    const pagesRead = total > 0 ? Math.min(next, total) : next;
    return this.update(id, { pagesRead });
  }

  startReading(id: string): Book | null {
    if (this.list().filter(b => b.status === "reading").length >= 2) return null;
    return this.update(id, { status: "reading" });
  }
  finish(id: string): Book | null {
    const b = this.books.find(x => x.id === id); if (!b) return null;
    const pagesRead = b.pages && b.pages > 0 ? b.pages : (b.pagesRead ?? 0);
    return this.update(id, { status: "done", pagesRead });
  }
  reread(id: string): Book | null {
    const b = this.books.find(x => x.id === id); if (!b) return null;
    const rr = (b.rereadCount ?? 0) + 1;
    return this.update(id, { status: "reading", pagesRead: 0, rereadCount: rr });
  }
}

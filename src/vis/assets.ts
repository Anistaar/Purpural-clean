// Découverte des assets via Vite + accès aux métadonnées JSON optionnelles.

export type BookMeta = {
  id: string;
  title?: string;
  author?: string;
  category?: string;
  pages?: number;
  pdfUrl?: string;
};

export type BookAsset = {
  id: string;
  glbUrl: string;
  meta?: BookMeta;
};

// Décors (world)
const WORLD_MODELS = import.meta.glob<string>("../assets/world/*.glb", {
  eager: true,
  as: "url"
});

// Livres séparés (.glb)
const BOOK_MODELS = import.meta.glob<string>("../assets/books/*.glb", {
  eager: true,
  as: "url"
});

// Métadonnées optionnelles (.json), même nom que le .glb
const BOOK_METAS = import.meta.glob<any>("../assets/books/*.json", {
  eager: true,
  import: "default"
});

// --- mapping id -> meta JSON ---
const META_BY_ID = new Map<string, any>();
for (const [path, data] of Object.entries(BOOK_METAS)) {
  META_BY_ID.set(basenameNoExt(path), data);
}

export function listWorldGlbs(): string[] {
  return Object.values(WORLD_MODELS);
}

export function listBookAssets(): BookAsset[] {
  const assets: BookAsset[] = [];
  for (const [path, url] of Object.entries(BOOK_MODELS)) {
    const id = basenameNoExt(path);
    const meta = getBookMeta(id);
    assets.push({ id, glbUrl: url, meta });
  }
  return assets;
}

export function getBookMeta(id: string): BookMeta | undefined {
  const raw = META_BY_ID.get(id);
  if (!raw) return undefined;
  return {
    id,
    title: raw.title ?? toTitle(id),
    author: raw.author ?? "",
    category: raw.category ?? "",
    pages: isFiniteNumber(raw.pages) ? Number(raw.pages) : undefined,
    pdfUrl: raw.pdfUrl ?? ""
  };
}

// Helpers
function basenameNoExt(p: string): string {
  const normalized = p.replace(/\\/g, "/");
  const m = normalized.match(/([^/]+)\.[^.]+$/);
  return m ? m[1] : normalized;
}
function toTitle(id: string): string {
  return id.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}
function isFiniteNumber(v: any): v is number {
  const n = Number(v);
  return Number.isFinite(n);
}

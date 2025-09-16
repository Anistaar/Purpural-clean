import { autoThemeByHour, toggleTheme } from "../theme";
import { must, escapeHtml } from "../utils/dom";
import { openPdf, normalizePdf } from "../pdf";
import { LibraryStore } from "./store";
import type { Book, BookStatus } from "./types";

function statusLabel(s: BookStatus) {
  return s === "reading" ? "En cours" : s === "done" ? "Lu" : "À lire";
}

export class LibraryUI {
  private store: LibraryStore;
  private selectedId: string | null = null;

  private listEl = must("#lib-list");
  private detailEl = must("#lib-detail");
  private elTitle = must("#detail-title");
  private elAuthor = must("#detail-author");
  private elStatus = must("#detail-status");
  private elPages = must("#detail-pages");
  private elCategory = must("#detail-category");
  private elPdf = must("#detail-pdf");

  private filterStatus: "" | BookStatus = "";
  private filterCategory = "";

  constructor(store: LibraryStore) {
    this.store = store;

    this.store.events.on((e) => {
      if (e.type === "books-changed" || e.type === "book-updated" || e.type === "book-removed") {
        this.renderAll();
      }
    });

    must("#lib-add").addEventListener("click", () => this.promptAdd());
    must("#filter-all").addEventListener("click", () => { this.filterStatus = ""; this.renderAll(); });
    must("#filter-todo").addEventListener("click", () => { this.filterStatus = "todo"; this.renderAll(); });
    must("#filter-reading").addEventListener("click", () => { this.filterStatus = "reading"; this.renderAll(); });
    must("#filter-done").addEventListener("click", () => { this.filterStatus = "done"; this.renderAll(); });

    const selCat = must<HTMLSelectElement>("#filter-category");
    const refreshCats = () => {
      const cats = this.store.categories();
      const cur = this.filterCategory;
      selCat.innerHTML = `<option value="">Toutes catégories</option>${cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}`;
      selCat.value = cur;
    };
    selCat.addEventListener("change", () => { this.filterCategory = selCat.value; this.renderAll(); });
    refreshCats();

    must("#btn-start").addEventListener("click", () => this.startSelected());
    must("#btn-finish").addEventListener("click", () => this.finishSelected());
    must("#btn-reread").addEventListener("click", () => this.rereadSelected());
    must("#btn-open").addEventListener("click", () => this.openPdfSelected());
    must("#btn-remove").addEventListener("click", () => this.removeSelected());
    must("#btn-addpages").addEventListener("click", () => {
      const input = must<HTMLInputElement>("#pagesDelta");
      const delta = parseInt(input.value || "0", 10);
      if (!this.selectedId || !delta) return;
      const nb = this.store.addPages(this.selectedId, delta);
      if (nb) { this.select(nb.id); this.renderAll(); }
    });

    must("#theme-toggle").addEventListener("click", () => toggleTheme());
    autoThemeByHour();

    this.renderAll();

    this.listEl.addEventListener("click", (ev) => {
      const target = ev.target as HTMLElement;
      const card = target.closest(".lib-item") as HTMLElement | null;
      if (card?.dataset.id) this.select(card.dataset.id);
    });
  }

  private filtered(): Book[] {
    let list = this.store.list();
    if (this.filterStatus) list = list.filter(b => b.status === this.filterStatus);
    if (this.filterCategory) list = list.filter(b => (b.category || "") === this.filterCategory);
    return list;
  }

  renderAll() {
    const books = this.filtered();
    this.listEl.innerHTML = "";

    for (const b of books) {
      const div = document.createElement("div");
      div.className = "lib-item";
      div.dataset.id = b.id;

      const label = statusLabel(b.status);
      const pagesInfo = (b.pages ?? 0) > 0 ? `${b.pagesRead ?? 0}/${b.pages} pages` : "—";
      const cat = b.category ? `<span class="chip" title="Catégorie">${escapeHtml(b.category)}</span>` : "";

      div.innerHTML = `
        <div class="lib-item__row">
          <div class="lib-item__title">${escapeHtml(b.title)}</div>
          <span class="badge ${b.status}">${label}</span>
        </div>
        <div class="lib-item__meta">
          <span>${escapeHtml(b.author || "Auteur inconnu")}</span>
          <span>•</span>
          <span>${pagesInfo}</span>
          ${cat}
        </div>
        <div class="progress"><span style="width:${b.progress}%;"></span></div>
      `;

      if (b.id === this.selectedId) div.classList.add("selected");
      this.listEl.appendChild(div);
    }

    if (!books.some(b => b.id === this.selectedId)) {
      this.selectedId = null;
      this.detailEl.style.display = "none";
    }
  }

  select(id: string) {
    this.selectedId = id;

    this.listEl.querySelectorAll(".lib-item.selected").forEach(el => el.classList.remove("selected"));
    const selectedEl = this.listEl.querySelector(`.lib-item[data-id="${id}"]`);
    if (selectedEl) selectedEl.classList.add("selected");

    const b = this.store.list().find(x => x.id === id);
    if (!b) return;

    const statusStr = statusLabel(b.status);
    this.elTitle.textContent = b.title;
    this.elAuthor.textContent = b.author ? `Auteur : ${b.author}` : "Auteur : —";
    this.elStatus.textContent = `Statut : ${statusStr} • Progression : ${b.progress}%`;
    this.elPages.textContent = (b.pages ?? 0) > 0 ? `${b.pagesRead ?? 0}/${b.pages} pages` : "Pages : —";
    this.elCategory.textContent = b.category ? `Catégorie : ${b.category}` : "Catégorie : —";

    // 🔗 Lien PDF normalisé
    if (b.pdfUrl) {
      const href = normalizePdf(b.pdfUrl);
      this.elPdf.innerHTML = `PDF : <a href="${href}" target="_blank" rel="noopener">Ouvrir</a>`;
    } else {
      this.elPdf.textContent = "PDF : —";
    }

    this.detailEl.style.display = "block";
  }

  private promptAdd() {
    const title = prompt("Titre du livre ?"); if (!title) return;
    const author = prompt("Auteur (optionnel)") || "";
    const category = prompt("Catégorie (optionnel)") || "";
    const pagesStr = prompt("Nombre de pages (optionnel)") || "";
    const pages = pagesStr ? Math.max(1, parseInt(pagesStr, 10) || 0) : 0;
    const pdfUrl = prompt("Lien PDF (optionnel, ex: /assets/pdfs/MonLivre.pdf ou MonLivre)") || "";
    const b = this.store.add({ title, author, category, pages, pdfUrl });
    this.renderAll(); this.select(b.id);
  }

  private startSelected() { if (!this.selectedId) return; const nb = this.store.startReading(this.selectedId); if (!nb) alert("Limite : 2 livres 'en cours' max."); else this.select(nb.id); }
  private finishSelected() { if (!this.selectedId) return; const nb = this.store.finish(this.selectedId); if (nb) this.select(nb.id); }
  private rereadSelected() { if (!this.selectedId) return; const nb = this.store.reread(this.selectedId); if (nb) this.select(nb.id); }
  private openPdfSelected() {
    if (!this.selectedId) return;
    const b = this.store.list().find(x => x.id === this.selectedId);
    if (!b || !b.pdfUrl) { alert("Aucun PDF associé."); return; }
    openPdf(b.pdfUrl);
  }
  private removeSelected() {
    if (!this.selectedId) return;
    if (!confirm("Supprimer ce livre ?")) return;
    this.store.remove(this.selectedId);
    this.selectedId = null;
    this.renderAll();
    this.detailEl.style.display = "none";
  }
}

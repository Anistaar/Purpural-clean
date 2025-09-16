import * as THREE from "three";
import { GLTFLoader } from "three-stdlib";
import { LibraryStore } from "../library/store";
import { listWorldGlbs, listBookAssets, type BookAsset } from "./assets";

/**
 * Mode "folder-only" garanti :
 *  - on charge les .glb du décor tels quels (non interactifs)
 *  - on charge les livres depuis src/assets/books/ UNIQUEMENT
 *  - on ne touche JAMAIS aux objets du décor
 *  - on ne raycaste QUE sur nos wrappers de livres
 *  - surlignage = scale léger (pas de matériaux modifiés)
 */
type HighlightMode = "none" | "scale";

type WorldVisOptions = {
  highlightMode?: HighlightMode;
  highlightScale?: number;
  onSelect?: (bookId: string) => void;
};

export class WorldVis {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dom: HTMLCanvasElement;
  private store: LibraryStore;
  private opts: Required<WorldVisOptions>;
  private loader = new GLTFLoader();

  private root = new THREE.Group();
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  /** id -> wrapper cliquable "book:<id>" */
  private bookGroups = new Map<string, THREE.Object3D>();
  /** liste des objets cliquables (UNIQUEMENT les livres) */
  private clickable: THREE.Object3D[] = [];

  private selectedId: string | null = null;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    dom: HTMLCanvasElement,
    store: LibraryStore,
    options?: WorldVisOptions
  ) {
    this.scene = scene;
    this.camera = camera;
    this.dom = dom;
    this.store = store;
    this.opts = {
      highlightMode: options?.highlightMode ?? "scale",
      highlightScale: options?.highlightScale ?? 1.04,
      onSelect: options?.onSelect ?? (() => {}),
    };

    this.onClick = this.onClick.bind(this);
    this.dom.addEventListener("click", this.onClick);
    this.scene.add(this.root);
  }

  async load() {
    // 1) Charger les décors → TOTALEMENT PASSIFS (jamais scannés, jamais raycastés)
    for (const url of listWorldGlbs()) {
      try {
        const gltf = await this.loader.loadAsync(url);
        // Par sécurité, on interdit explicitement le raycast sur le décor
        gltf.scene.traverse(o => {
          (o as any).isDecor = true;
        });
        this.root.add(gltf.scene);
      } catch (e) {
        console.warn("[world] échec décor:", url, e);
      }
    }

    // 2) Charger UNIQUEMENT les livres du dossier
    for (const asset of listBookAssets()) {
      await this.mountBook(asset);
    }

    this.rebuildClickable();
    console.info(`[world] Livres (folder-only): ${[...this.bookGroups.keys()].join(", ") || "—"}`);
  }

  dispose() {
    this.dom.removeEventListener("click", this.onClick);
    this.scene.remove(this.root);
  }

  // ---------- Livres du dossier ----------
  private async mountBook(asset: BookAsset) {
    try {
      const gltf = await this.loader.loadAsync(asset.glbUrl);

      // Wrapper cliquable "book:<id>" (objet NU portant l'ID)
      const wrapper = new THREE.Object3D();
      wrapper.name = `book:${asset.id}`;
      (wrapper.userData ||= {}).bookId = asset.id;

      // IMPORTANT : le décor et les livres ne doivent pas partager d'objets
      // on ajoute la scène du livre telle quelle sous le wrapper
      wrapper.add(gltf.scene);

      // Option : désactiver le frustumCulled si tu as des models très fins
      wrapper.traverse(o => (o.frustumCulled = false));

      this.root.add(wrapper);
      this.bookGroups.set(asset.id, wrapper);

      // Métadonnées -> store
      this.store.addFromBlender({
        id: asset.id,
        title: asset.meta?.title ?? asset.id,
        author: asset.meta?.author ?? "",
        category: asset.meta?.category ?? "",
        pages: asset.meta?.pages,
        pdfUrl: asset.meta?.pdfUrl ?? ""
      });
    } catch (e) {
      console.warn("[world] échec livre:", asset.id, asset.glbUrl, e);
    }
  }

  private rebuildClickable() {
    this.clickable = Array.from(this.bookGroups.values());
  }

  // ---------- Interaction : on ne raycaste QUE les livres ----------
  private onClick(ev: MouseEvent) {
    if (this.clickable.length === 0) return;

    const rect = this.dom.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects(this.clickable, true); // ✅ livres seulement
    if (hits.length === 0) return;

    // remonter jusqu'au wrapper "book:<id>"
    let obj: THREE.Object3D | null = hits[0].object;
    let id: string | null = null;
    while (obj && !id) {
      id = this.getBookId(obj);
      obj = obj.parent;
    }
    if (!id) return;

    if (this.bookGroups.has(id)) {
      this.opts.onSelect(id);
      this.highlight(id);
    }
  }

  highlight(id: string | null) {
    this.selectedId = id;
    this.bookGroups.forEach((group, bookId) => {
      const selected = bookId === id;
      if (this.opts.highlightMode === "scale") {
        group.scale.setScalar(selected ? this.opts.highlightScale : 1.0);
      }
    });
  }

  // ---------- Helpers ----------
  private getBookId(obj: THREE.Object3D): string | null {
    const ud: any = obj.userData || {};
    if (typeof ud.bookId === "string") {
      const s = ud.bookId.trim().toLowerCase();
      return /^[a-z0-9-]+$/.test(s) ? s : null;
    }
    const m = (obj.name || "").match(/^book:([a-z0-9-]+)$/i);
    return m ? m[1].toLowerCase() : null;
  }
}

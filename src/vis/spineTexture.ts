import * as THREE from "three";
import type { Book } from "../library/types";
import { makeSpineTexture } from "./spineTexture";

export class BooksVis {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dom: HTMLCanvasElement;

  private root = new THREE.Group();
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private meshes = new Map<string, THREE.Mesh>();
  private selectedId: string | null = null;

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dom: HTMLCanvasElement) {
    this.scene = scene; this.camera = camera; this.dom = dom;
    this.scene.add(this.root);
    this.buildWallAndShelves();
    this.onClick = this.onClick.bind(this);
    dom.addEventListener("click", this.onClick);
  }

  dispose() { this.dom.removeEventListener("click", this.onClick); }

  private buildWallAndShelves() {
    // mur
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x30343b, roughness: 0.95 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(40, 6, 0.4), wallMat);
    wall.position.set(0, 3, -2); wall.receiveShadow = true; wall.castShadow = true;
    this.root.add(wall);
    // étagères
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4f, roughness: 0.85, metalness: 0.05 });
    [1.2, 2.6, 4.0].forEach(y => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(36, 0.12, 0.8), shelfMat);
      plank.position.set(0, y, -1.6); plank.receiveShadow = true; plank.castShadow = true;
      this.root.add(plank);
    });
  }

  setBooks(books: Book[]) {
    // purge
    for (const m of this.meshes.values()) { this.root.remove(m); m.geometry.dispose(); }
    this.meshes.clear();

    const levels = { todo: 1.2, reading: 2.6, done: 4.0 } as const;
    const perRow = 28;

    const grouped = {
      todo: books.filter(b => b.status === "todo"),
      reading: books.filter(b => b.status === "reading"),
      done: books.filter(b => b.status === "done"),
    };

    (Object.keys(grouped) as Array<keyof typeof grouped>).forEach((k) => {
      const y = levels[k];
      grouped[k].forEach((b, i) => {
        const col = i % perRow;
        const x = -17 + col * (36 / perRow);
        const mesh = this.makeBookMesh(b);
        mesh.position.set(x, y + mesh.scale.y / 2, -1.30);
        this.root.add(mesh);
        this.meshes.set(b.id, mesh);
      });
    });

    // re-appliquer highlight si sélection existante
    if (this.selectedId) this.highlight(this.selectedId);
  }

  highlight(id: string | null) {
    this.selectedId = id;
    this.meshes.forEach((m, bookId) => {
      const mats = m.material as THREE.Material[];
      const spine = mats[mats.length - 1] as THREE.MeshStandardMaterial;
      if (spine && "emissive" in spine) {
        spine.emissive = new THREE.Color(bookId === id ? 0x335577 : 0x000000);
        spine.emissiveIntensity = bookId === id ? 0.35 : 0.0;
      }
      m.scale.setScalar(bookId === id ? 1.04 : 1.0);
    });
  }

  private makeBookMesh(b: Book): THREE.Mesh {
    const thickness = clamp(0.06 + (b.pages ?? 0) / 900 * 0.16, 0.06, 0.24);
    const height = 0.9 + ((b.title.length % 6) * 0.1);
    const depth = 0.26;

    const geom = new THREE.BoxGeometry(thickness, height, depth);
    const side = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.9 });
    const spineTex = makeSpineTexture(b);
    const spine = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.75 });

    const mats: THREE.Material[] = [side, side, side, side, side, spine];
    const mesh = new THREE.Mesh(geom, mats);
    mesh.castShadow = true; mesh.receiveShadow = true;
    (mesh.userData as any).bookId = b.id;
    return mesh;
  }

  private onClick(ev: MouseEvent) {
    const rect = this.dom.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects(Array.from(this.meshes.values()));
    if (hits.length > 0) {
      const id = (hits[0].object.userData || {}).bookId as string | undefined;
      if (id) {
        const el = document.querySelector(`.lib-item[data-id="${id}"]`) as HTMLDivElement | null;
        if (el) el.click();
        this.highlight(id);
      }
    }
  }
}

function clamp(x: number, a: number, b: number) { return Math.max(a, Math.min(b, x)); }

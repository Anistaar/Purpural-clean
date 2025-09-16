import * as THREE from "three";
import { OrbitControls } from "three-stdlib";

export class SceneApp {
  private mount: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene_: THREE.Scene;
  private camera_: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  constructor(mount: HTMLElement) {
    this.mount = mount;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.scene_ = new THREE.Scene();
    this.camera_ = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
    this.controls = new OrbitControls(this.camera_, this.renderer.domElement);

    this.onResize = this.onResize.bind(this);
    this.tick = this.tick.bind(this);
  }

  async init(): Promise<void> {
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;

    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.mount.appendChild(this.renderer.domElement);

    this.scene_.background = new THREE.Color(0x222831);
    this.camera_.aspect = w / h;
    this.camera_.updateProjectionMatrix();
    this.camera_.position.set(10, 5, 12);

    this.controls.enableDamping = true;
    this.controls.target.set(0, 2.5, -1.6);

    // lights
    this.scene_.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(8, 12, 6);
    dir.castShadow = true;
    dir.shadow.radius = 4;
    this.scene_.add(dir);

    // sol / trottoir (placeholder)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 20),
      new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 1 })
    );
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.scene_.add(road);

    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 6),
      new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 1 })
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.z = -2;
    sidewalk.receiveShadow = true;
    this.scene_.add(sidewalk);

    window.addEventListener("resize", this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  private onResize() {
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.camera_.aspect = w / h;
    this.camera_.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private tick() {
    this.controls.update();
    this.renderer.render(this.scene_, this.camera_);
  }

  getScene() { return this.scene_; }
  getCamera() { return this.camera_; }
  getCanvas() { return this.renderer.domElement; }
}

import * as THREE from "three";
import { FRAME_MODEL_DIMENSIONS, type FramePose } from "@/lib/try-on-fit";

function createLensShape(shape: string, centerX: number) {
  const width = shape === "Aviator" ? 0.92 : shape === "Cat-eye" ? 0.94 : 1;
  const height = shape === "Aviator" ? 0.76 : 0.62;
  const left = centerX - width / 2;
  const right = centerX + width / 2;
  const top = height / 2;
  const bottom = -height / 2;
  const lens = new THREE.Shape();

  if (shape === "Round" || shape === "Oval") {
    lens.absellipse(centerX, 0, width / 2, height / 2, 0, Math.PI * 2, false, 0);
  } else if (shape === "Aviator") {
    lens.moveTo(left, top * 0.78);
    lens.quadraticCurveTo(centerX, top * 1.12, right, top * 0.78);
    lens.quadraticCurveTo(right * 0.98, bottom * 0.2, centerX, bottom);
    lens.quadraticCurveTo(left * 0.98, bottom * 0.2, left, top * 0.78);
  } else if (shape === "Cat-eye") {
    lens.moveTo(left, top * 0.55);
    lens.quadraticCurveTo(centerX - width * 0.25, top * 1.08, right, top);
    lens.quadraticCurveTo(right * 0.95, bottom, centerX, bottom);
    lens.quadraticCurveTo(left * 0.9, bottom * 0.9, left, top * 0.55);
  } else if (shape === "Geometric") {
    lens.moveTo(left + width * 0.2, top);
    lens.lineTo(right - width * 0.2, top);
    lens.lineTo(right, 0);
    lens.lineTo(right - width * 0.16, bottom);
    lens.lineTo(left + width * 0.16, bottom);
    lens.lineTo(left, 0);
    lens.closePath();
  } else if (shape === "Wayfarer" || shape === "Clubmaster") {
    lens.moveTo(left, top * 0.7);
    lens.quadraticCurveTo(left, top, centerX, top);
    lens.quadraticCurveTo(right, top, right, top * 0.7);
    lens.lineTo(right * 0.98, bottom * 0.55);
    lens.quadraticCurveTo(centerX, bottom * 1.15, left * 0.98, bottom * 0.55);
    lens.closePath();
  } else {
    lens.moveTo(left, top * 0.78);
    lens.quadraticCurveTo(left, top, centerX, top);
    lens.quadraticCurveTo(right, top, right, top * 0.78);
    lens.lineTo(right, bottom * 0.7);
    lens.quadraticCurveTo(centerX, bottom * 1.15, left, bottom * 0.7);
    lens.closePath();
  }
  return lens;
}

function addTube(group: THREE.Group, points: THREE.Vector3[], material: THREE.Material, radius: number) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, Math.max(points.length * 12, 24), radius, 8, false);
  group.add(new THREE.Mesh(geometry, material));
}

export class TryOnRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private frame = new THREE.Group();
  private width = 0;
  private height = 0;
  private readonly smoothedRotation = new THREE.Quaternion();
  private hasSmoothedRotation = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.z = 100;
    this.scene.add(this.frame);
  }

  setSize(width: number, height: number) {
    if (width <= 0 || height <= 0 || (this.width === width && this.height === height)) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
  }

  setFrame(shape: string, color: string, tinted: boolean) {
    this.disposeFrame();
    const group = new THREE.Group();
    const geometry = new THREE.Group();
    const frameMaterial = new THREE.MeshStandardMaterial({ color, metalness: 0.38, roughness: 0.3 });
    const lensMaterial = new THREE.MeshBasicMaterial({
      color: tinted ? "#7196a7" : "#b9e8e8",
      transparent: true,
      opacity: tinted ? 0.28 : 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (const centerX of [-0.62, 0.62]) {
      const lensShape = createLensShape(shape, centerX);
      const lensGeometry = new THREE.ShapeGeometry(lensShape, 24);
      const lens = new THREE.Mesh(lensGeometry, lensMaterial);
      lens.position.z = -0.015;
      geometry.add(lens);
      const outline = lensShape.getPoints(48).map((point) => new THREE.Vector3(point.x, point.y, 0));
      outline.push(outline[0]);
      addTube(geometry, outline, frameMaterial, 0.035);
    }

    addTube(geometry, [
      new THREE.Vector3(-0.15, 0.17, 0),
      new THREE.Vector3(-0.08, 0.22, 0.025),
      new THREE.Vector3(0, 0.2, 0.04),
      new THREE.Vector3(0.08, 0.22, 0.025),
      new THREE.Vector3(0.15, 0.17, 0),
    ], frameMaterial, 0.035);

    for (const side of [-1, 1]) {
      addTube(geometry, [
        new THREE.Vector3(side * 1.1, 0.19, 0),
        new THREE.Vector3(side * 1.25, 0.17, -0.18),
        new THREE.Vector3(side * 1.45, 0.1, -0.56),
        new THREE.Vector3(side * 1.55, 0.03, -0.88),
      ], frameMaterial, 0.026);
    }

    geometry.position.y = -FRAME_MODEL_DIMENSIONS.bridgeAnchorY;
    group.add(geometry);
    this.frame = group;
    this.scene.add(group);
  }

  render(pose: FramePose, rotationAlpha = 1) {
    if (!this.width || !this.height) return;
    this.frame.visible = true;
    this.frame.position.set(pose.x - this.width / 2, this.height / 2 - pose.y, 0);
    this.frame.scale.setScalar(pose.width / FRAME_MODEL_DIMENSIONS.frontWidth);
    const targetRotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pose.pitch, pose.yaw, pose.roll, "XYZ"),
    );
    if (this.hasSmoothedRotation) {
      this.smoothedRotation.slerp(targetRotation, Math.min(1, Math.max(0, rotationAlpha)));
    } else {
      this.smoothedRotation.copy(targetRotation);
      this.hasSmoothedRotation = true;
    }
    this.frame.quaternion.copy(this.smoothedRotation);
    this.renderer.render(this.scene, this.camera);
  }

  getProjectedBridge() {
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    const projected = this.frame.localToWorld(new THREE.Vector3()).project(this.camera);
    return {
      x: ((projected.x + 1) / 2) * this.width,
      y: ((1 - projected.y) / 2) * this.height,
    };
  }

  clear() {
    this.frame.visible = false;
    this.hasSmoothedRotation = false;
    this.renderer.clear();
  }

  dispose() {
    this.disposeFrame();
    this.renderer.dispose();
  }

  private disposeFrame() {
    this.scene.remove(this.frame);
    this.frame.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
  }
}

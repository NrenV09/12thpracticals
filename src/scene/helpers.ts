import * as THREE from 'three';
import type { PartInfo } from '../types/lab';
import { createContactShadowTexture, createMeterDialTexture, createLabelTexture } from './textures';

export interface SceneSharedAssets {
  isSoftwareGl: boolean;
  maxAniso: number;
  glassMat: THREE.MeshPhysicalMaterial;
  liquidBaseMat: THREE.MeshPhysicalMaterial;
  brassMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  porcelainMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  contactShadowTex: THREE.CanvasTexture;
}

export function tagPart(obj: THREE.Object3D, name: string, detail: string, interactables: THREE.Object3D[]): void {
  obj.userData.partInfo = { name, detail } satisfies PartInfo;
  obj.traverse((child) => {
    child.userData.partInfo = { name, detail } satisfies PartInfo;
  });
  interactables.push(obj);
}

export function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  radiusX: number,
  radiusZ = radiusX,
  x = 0,
  z = 0,
  y = 0.006,
  opacity = 0.52
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 1;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a multi-part borosilicate conical (Erlenmeyer) flask grounded at y = 0.
 */
export function buildConicalFlask(assets: SceneSharedAssets, height = 0.95, baseR = 0.38): THREE.Group {
  const group = new THREE.Group();
  const neckR = baseR * 0.27;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(baseR * 0.92, 0.0),
    new THREE.Vector2(baseR, 0.06),
    new THREE.Vector2(baseR * 0.98, 0.14),
    new THREE.Vector2(neckR, height * 0.72),
    new THREE.Vector2(neckR, height * 0.94),
    new THREE.Vector2(neckR * 1.18, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  const mesh = new THREE.Mesh(geo, assets.glassMat);
  mesh.castShadow = true;
  mesh.renderOrder = 4;
  group.add(mesh);

  // Rolled lip ring
  const lip = new THREE.Mesh(new THREE.TorusGeometry(neckR * 1.14, 0.015, 10, 28), assets.glassMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = height;
  lip.renderOrder = 5;
  group.add(lip);

  return group;
}

/**
 * Builds a borosilicate beaker with pouring lip grounded at y = 0.
 */
export function buildBeaker(assets: SceneSharedAssets, radius = 0.36, height = 0.78): THREE.Group {
  const group = new THREE.Group();
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.94, 0),
    new THREE.Vector2(radius, 0.04),
    new THREE.Vector2(radius, height * 0.96),
    new THREE.Vector2(radius * 1.07, height),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), assets.glassMat);
  body.castShadow = true;
  body.renderOrder = 4;
  group.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.05, 0.014, 10, 32), assets.glassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height;
  rim.renderOrder = 5;
  group.add(rim);

  return group;
}

/**
 * Builds an analog lab meter (Voltmeter / Ammeter / Galvanometer) grounded at y = 0.
 * Returns the group and needle pivot for live angular deflection.
 */
export function buildAnalogMeter(
  assets: SceneSharedAssets,
  label: string,
  minVal: number,
  maxVal: number,
  accentHex = '#b91c1c',
  bodyColor = 0x262c36
): { group: THREE.Group; needlePivot: THREE.Group; setValue: (v: number) => void } {
  const group = new THREE.Group();

  // Slanted bakelite housing
  const baseMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.1 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.72), baseMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.46), baseMat);
  housing.position.set(0, 0.44, -0.05);
  housing.rotation.x = -0.22;
  housing.castShadow = true;
  group.add(housing);

  // Dial face (unlit basic material keeps scale markings razor-sharp and never blown out by key lights)
  const dialTex = createMeterDialTexture(assets.maxAniso, label, minVal, maxVal, accentHex);
  const dialMat = new THREE.MeshBasicMaterial({ map: dialTex });
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), dialMat);
  dial.position.set(0, 0.45, 0.2);
  dial.rotation.x = -0.22;
  group.add(dial);

  // Brass bezel frame cleanly seated in front of housing (z=0.18) and behind dial (z=0.20)
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.57, 0.02), assets.brassMat);
  bezel.position.set(0, 0.45, 0.186);
  bezel.rotation.x = -0.22;
  group.add(bezel);

  // Needle pivot positioned accurately near bottom of dial
  const needleHolder = new THREE.Group();
  needleHolder.position.set(0, 0.45, 0.21);
  needleHolder.rotation.x = -0.22;
  group.add(needleHolder);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, -0.155, 0);
  needleHolder.add(needlePivot);

  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.28, 0.008),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.2 })
  );
  needle.position.y = 0.14;
  needlePivot.add(needle);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 16), assets.brassMat);
  hub.rotation.x = Math.PI / 2;
  needlePivot.add(hub);

  // Glass cover
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.52),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.06,
      metalness: 0,
      depthWrite: false,
    })
  );
  cover.position.set(0, 0.45, 0.22);
  cover.rotation.x = -0.22;
  cover.renderOrder = 6;
  group.add(cover);

  // Red & Black binding terminals
  const redTerm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.11, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
  );
  redTerm.position.set(-0.26, 0.19, 0.25);
  group.add(redTerm);

  const blkTerm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.11, 16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
  );
  blkTerm.position.set(0.26, 0.19, 0.25);
  group.add(blkTerm);

  const setValue = (v: number) => {
    const t = Math.min(1, Math.max(0, (v - minVal) / (maxVal - minVal)));
    // Sweep matches canvas arc: left (-0.32 * PI) to right (+0.32 * PI)
    needlePivot.rotation.z = (0.5 - t) * Math.PI * 0.64;
  };

  return { group, needlePivot, setValue };
}

/**
 * Builds a classic wooden resistance box with removable brass plugs.
 */
export function buildResistanceBox(assets: SceneSharedAssets, labelText = 'R-BOX'): THREE.Group {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.56), assets.woodMat);
  box.position.y = 0.18;
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const eboniteTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.04, 0.53),
    new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.45, metalness: 0.05 })
  );
  eboniteTop.position.y = 0.38;
  group.add(eboniteTop);

  // Brass blocks + plugs
  for (let i = 0; i < 4; i++) {
    const x = -0.3 + i * 0.2;
    const brassBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.16), assets.brassMat);
    brassBlock.position.set(x, 0.425, 0.05);
    group.add(brassBlock);

    if (i < 3) {
      const plugStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.11, 14), assets.brassMat);
      plugStem.position.set(x + 0.1, i === 1 ? 0.51 : 0.45, 0.05);
      const plugCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.05, 14), assets.rubberMat);
      plugCap.position.set(x + 0.1, i === 1 ? 0.58 : 0.52, 0.05);
      group.add(plugStem, plugCap);
    }
  }

  // Front label plate
  const lbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.21),
    new THREE.MeshBasicMaterial({ map: createLabelTexture(assets.maxAniso, labelText, 'OHMS', '#b45309') })
  );
  lbl.position.set(0, 0.19, 0.282);
  group.add(lbl);

  return group;
}

/**
 * Builds a Bunsen burner + optional animated dual-cone flame.
 */
export function buildBunsenBurner(assets: SceneSharedAssets): {
  group: THREE.Group;
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.09, 24), assets.ironMat);
  base.position.y = 0.045;
  base.castShadow = true;
  group.add(base);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.12, 18), assets.brassMat);
  collar.position.y = 0.16;
  group.add(collar);

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.62, 20), assets.chromeMat);
  tube.position.y = 0.45;
  tube.castShadow = true;
  group.add(tube);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12), assets.brassMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(0.22, 0.09, 0);
  group.add(nozzle);

  const outerFlameGeo = new THREE.ConeGeometry(0.11, 0.56, 20, 1, false);
  outerFlameGeo.translate(0, 0.28, 0);
  const outerFlame = new THREE.Mesh(
    outerFlameGeo,
    new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.72, depthWrite: false })
  );
  outerFlame.position.y = 0.75;
  outerFlame.renderOrder = 7;
  group.add(outerFlame);

  const innerFlameGeo = new THREE.ConeGeometry(0.052, 0.26, 16, 1, false);
  innerFlameGeo.translate(0, 0.13, 0);
  const innerFlame = new THREE.Mesh(
    innerFlameGeo,
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9, depthWrite: false })
  );
  innerFlame.position.y = 0.75;
  innerFlame.renderOrder = 8;
  group.add(innerFlame);

  return { group, outerFlame, innerFlame };
}

/**
 * Helper to create a curved insulated wire connecting two 3D points.
 */
export function buildWire(p1: THREE.Vector3, p2: THREE.Vector3, sag: number, colorHex: number): THREE.Mesh {
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  mid.y = Math.max(0.04, Math.min(p1.y, p2.y) - sag);
  mid.z += sag * 0.65;
  const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
  const geo = new THREE.TubeGeometry(curve, 24, 0.018, 8, false);
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.52, metalness: 0.08 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Builds the shared granite laboratory bench & daylight tiled room shell.
 */
export function buildLabEnvironment(scene: THREE.Scene, maxAniso: number, graniteMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }, tileTex: THREE.CanvasTexture): THREE.Group {
  const env = new THREE.Group();

  // Honed dark slate-granite bench top (surface precisely at y = 0)
  const benchGeo = new THREE.BoxGeometry(11.5, 0.24, 6.2);
  const benchMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: graniteMaps.map,
    bumpMap: graniteMaps.bumpMap,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.08,
  });
  const benchTop = new THREE.Mesh(benchGeo, benchMat);
  benchTop.position.set(0, -0.12, 0);
  benchTop.receiveShadow = true;
  env.add(benchTop);

  // Subtle chamfered front apron trim
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.45, metalness: 0.2 });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(11.54, 0.06, 0.06), trimMat);
  frontTrim.position.set(0, -0.22, 3.11);
  env.add(frontTrim);

  // Wooden cabinet skirt beneath bench
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.05 });
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(11.1, 2.2, 5.7), cabMat);
  cabinet.position.set(0, -1.34, -0.08);
  env.add(cabinet);

  // Subtle academic ceramic-tiled back wall
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 11),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tileTex, roughness: 0.82, metalness: 0.02 })
  );
  backWall.position.set(0, 4.1, -3.15);
  backWall.receiveShadow = true;
  env.add(backWall);

  // Rear oak backsplash lip flush on the bench
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.28, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.55, metalness: 0.1 })
  );
  lip.position.set(0, 0.14, -3.06);
  env.add(lip);

  scene.add(env);
  void maxAniso;
  void createContactShadowTexture;
  return env;
}

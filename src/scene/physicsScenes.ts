import * as THREE from 'three';
import type { SceneFamily } from '../types/lab';
import {
  computeConcaveLensCombo,
  computeConcaveMirror,
  computeDiodeVI,
  computeGalvanometerMerit,
  computeGalvoToAmmeter,
  computeHouseholdCircuit,
  computeMeterBridge,
  computeOhmsLaw,
  computePolarisation,
  computePrism,
  computeThinLens,
} from '../simulation/math';
import {
  type SceneSharedAssets,
  addContactShadow,
  buildAnalogMeter,
  buildResistanceBox,
  buildWire,
  tagPart,
} from './helpers';
import { createLabelTexture, createProtractorBoardTexture, createRulerScaleTexture } from './textures';
import type { ActiveSceneHandle } from './chemistryScenes';

function buildPlugKey(assets: SceneSharedAssets, label: string): { group: THREE.Group; setClosed: (closed: boolean) => void } {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.1, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.45 })
  );
  base.position.y = 0.05;
  base.castShadow = true;
  const blkL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.16), assets.brassMat);
  blkL.position.set(-0.09, 0.135, 0);
  const blkR = blkL.clone();
  blkR.position.x = 0.09;

  const plug = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.12, 12), assets.brassMat);
  stem.position.y = 0.06;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.06, 14), assets.rubberMat);
  cap.position.y = 0.14;
  plug.add(stem, cap);
  plug.position.set(0, 0.12, 0);

  const lbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.11),
    new THREE.MeshBasicMaterial({ map: createLabelTexture(assets.maxAniso, label, 'KEY', '#334155') })
  );
  lbl.position.set(0, 0.05, 0.132);
  g.add(base, blkL, blkR, plug, lbl);

  return {
    group: g,
    setClosed(closed: boolean) {
      plug.position.y = closed ? 0.1 : 0.3;
      plug.rotation.z = closed ? 0 : 0.28;
    },
  };
}

function buildBobbinCoil(assets: SceneSharedAssets, colorHex = 0xb45309, x = 0, z = 0): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const coilGroup = new THREE.Group();
  coilGroup.position.set(x, 0, z);
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.42), assets.woodMat);
  cBase.position.y = 0.035;
  cBase.castShadow = true;
  const cCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.46, 20), assets.porcelainMat);
  cCore.rotation.z = Math.PI / 2;
  cCore.position.y = 0.2;
  const cCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20), assets.rubberMat);
  cCapL.rotation.z = Math.PI / 2;
  cCapL.position.set(-0.24, 0.2, 0);
  const cCapR = cCapL.clone();
  cCapR.position.x = 0.24;
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.88, roughness: 0.24, emissive: 0x000000 });
  for (let i = 0; i < 8; i++) {
    const turn = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.015, 8, 24), mat);
    turn.rotation.y = Math.PI / 2;
    turn.position.set(-0.18 + i * 0.052, 0.2, 0);
    coilGroup.add(turn);
  }
  coilGroup.add(cBase, cCore, cCapL, cCapR);
  return { group: coilGroup, mat };
}

function buildBatteryEliminator(assets: SceneSharedAssets, x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.72, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.22 })
  );
  body.position.y = 0.36;
  body.castShadow = true;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20), assets.brassMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0, 0.46, 0.35);
  const redTerm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.1, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
  );
  redTerm.rotation.x = Math.PI / 2;
  redTerm.position.set(0.3, 0.2, 0.35);
  const blkTerm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
  );
  blkTerm.rotation.x = Math.PI / 2;
  blkTerm.position.set(-0.3, 0.2, 0.35);
  const lbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.16),
    new THREE.MeshBasicMaterial({ map: createLabelTexture(assets.maxAniso, 'BATTERY', 'DC SUPPLY', '#0f172a') })
  );
  lbl.position.set(0, 0.2, 0.335);
  g.add(body, knob, redTerm, blkTerm, lbl);
  return g;
}

function buildRheostat(assets: SceneSharedAssets, x: number, z: number): { group: THREE.Group; slider: THREE.Mesh } {
  const rheo = new THREE.Group();
  rheo.position.set(x, 0, z);
  const rTube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.32, 24), assets.porcelainMat);
  rTube.rotation.z = Math.PI / 2;
  rTube.position.y = 0.26;
  rTube.castShadow = true;
  const rLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.34), assets.ironMat);
  rLeg1.position.set(-0.68, 0.19, 0);
  const rLeg2 = rLeg1.clone();
  rLeg2.position.x = 0.68;
  const rRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.44, 12), assets.chromeMat);
  rRod.rotation.z = Math.PI / 2;
  rRod.position.y = 0.48;
  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.26), assets.brassMat);
  slider.position.set(0, 0.48, 0);
  rheo.add(rTube, rLeg1, rLeg2, rRod, slider);
  return { group: rheo, slider };
}

function drawDiffractionCanvas(canvas: HTMLCanvasElement, slitMm: number, distanceM: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);

  // Physical single-slit Fraunhofer intensity: I(x) = sinc^2(pi * d * x / (lambda * D))
  const dM = Math.max(0.04, slitMm) * 1e-3;
  const lambdaM = 650e-9;
  const screenHalfWidthM = 0.018; // ±18 mm across viewing screen

  for (let px = 0; px < w; px++) {
    const xM = ((px / (w - 1)) * 2 - 1) * screenHalfWidthM;
    const beta = (Math.PI * dM * xM) / (lambdaM * distanceM);
    const intensity = Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
    // Gamma boost so secondary maxima remain clearly visible like in a dark room laser photo
    const vis = Math.min(1, Math.pow(intensity, 0.52));
    const r = Math.round(255 * vis);
    const g = Math.round(42 * Math.pow(vis, 2.2));
    const b = Math.round(35 * Math.pow(vis, 2.8));
    const grad = ctx.createLinearGradient(px, 0, px, h);
    grad.addColorStop(0, '#09090b');
    grad.addColorStop(0.28, `rgb(${Math.round(r * 0.45)}, ${Math.round(g * 0.3)}, ${Math.round(b * 0.3)})`);
    grad.addColorStop(0.5, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(0.72, `rgb(${Math.round(r * 0.45)}, ${Math.round(g * 0.3)}, ${Math.round(b * 0.3)})`);
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(px, 0, 1, h);
  }
}

export function buildPhysicsScene(
  id: SceneFamily,
  assets: SceneSharedAssets
): ActiveSceneHandle {
  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];

  // -------------------- EXP 1: OHM'S LAW (R/l) --------------------
  if (id === 'phy-exp-1') {
    const battery = buildBatteryEliminator(assets, -1.35, -0.58);
    addContactShadow(group, assets.contactShadowTex, 0.72, 0.52, -1.35, -0.58);
    tagPart(battery, 'DC Battery Supply', 'Provides regulated DC voltage across the circuit.', interactables);
    group.add(battery);

    const ammeter = buildAnalogMeter(assets, 'mA', 0, 500, '#0284c7');
    ammeter.group.position.set(-0.2, 0, -0.62);
    const voltmeter = buildAnalogMeter(assets, 'V', 0, 3, '#dc2626');
    voltmeter.group.position.set(1.05, 0, -0.62);
    tagPart(ammeter.group, 'Milliammeter (0–500 mA)', 'Least count 10 mA. Connected in series to measure current I.', interactables);
    tagPart(voltmeter.group, 'Voltmeter (0–3 V)', 'Least count 0.05 V. Connected in parallel across the wire coil.', interactables);
    group.add(ammeter.group, voltmeter.group);

    const rheo = buildRheostat(assets, -0.9, 0.65);
    tagPart(rheo.group, 'Rheostat', 'Sliding contact adjusts potential difference across the wire.', interactables);
    group.add(rheo.group);

    const key = buildPlugKey(assets, 'K');
    key.group.position.set(0.18, 0, 0.68);
    tagPart(key.group, 'One-Way Key K', 'Opened between readings to prevent Joule heating of the resistance wire.', interactables);
    group.add(key.group);

    const coil = buildBobbinCoil(assets, 0xb45309, 1.12, 0.68);
    tagPart(coil.group, 'Resistance Wire Coil (l = 28 cm)', 'Mean R = 1.56 Ω, R/l = 5.57 × 10⁻² Ω cm⁻¹.', interactables);
    group.add(coil.group);

    group.add(
      buildWire(new THREE.Vector3(-1.05, 0.2, -0.23), new THREE.Vector3(-0.46, 0.2, -0.37), 0.05, 0xdc2626),
      buildWire(new THREE.Vector3(0.06, 0.2, -0.37), new THREE.Vector3(0.88, 0.2, 0.68), 0.08, 0x0f172a),
      buildWire(new THREE.Vector3(0.79, 0.2, -0.37), new THREE.Vector3(0.88, 0.2, 0.68), 0.05, 0x2563eb),
      buildWire(new THREE.Vector3(1.31, 0.2, -0.37), new THREE.Vector3(1.36, 0.2, 0.68), 0.05, 0x0f172a),
      buildWire(new THREE.Vector3(-1.65, 0.2, -0.23), new THREE.Vector3(-1.58, 0.2, 0.65), 0.06, 0x0f172a),
      buildWire(new THREE.Vector3(-0.22, 0.2, 0.65), new THREE.Vector3(0.0, 0.14, 0.68), 0.04, 0xdc2626)
    );

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const keyOn = Boolean(state.keyClosed ?? true);
        const v = keyOn ? Number(state.voltage ?? 0.55) : 0;
        const len = Number(state.wireLength ?? 28);
        const res = computeOhmsLaw(v, len);
        key.setClosed(keyOn);
        voltmeter.setValue(res.voltage);
        ammeter.setValue(res.currentMa);
        rheo.slider.position.x = -0.5 + (Number(state.voltage ?? 0.55) / 0.9) * 1.0;
        coil.group.scale.x = 0.8 + (len / 60) * 0.5;
        coil.mat.emissive.setHex(res.currentMa > 420 ? 0x7c2d12 : 0x000000);
        coil.mat.emissiveIntensity = res.currentMa > 420 ? 0.35 : 0;
      },
    };
  }

  // -------------------- EXP 2 & 3: METRE BRIDGE --------------------
  if (id === 'phy-exp-2' || id === 'phy-exp-3') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.72), assets.woodMat);
    board.position.set(0, 0.07, 0.45);
    board.castShadow = true;
    board.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 2.15, 0.65, 0, 0.45);
    tagPart(board, '100 cm Metre Bridge Board', 'Uniform slide wire mounted over a graduated 100 cm scale.', interactables);
    group.add(board);

    const rulerTex = createRulerScaleTexture(assets.maxAniso, 100);
    const ruler = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.24),
      new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.75 })
    );
    ruler.rotation.x = -Math.PI / 2;
    ruler.position.set(0, 0.146, 0.48);
    group.add(ruler);

    const slideWire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3.4, 10), assets.chromeMat);
    slideWire.rotation.z = Math.PI / 2;
    slideWire.position.set(0, 0.16, 0.68);
    group.add(slideWire);

    const leftStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.54), assets.brassMat);
    leftStrip.position.set(-1.75, 0.155, 0.45);
    const rightStrip = leftStrip.clone();
    rightStrip.position.x = 1.75;
    group.add(leftStrip, rightStrip);

    const jockey = new THREE.Group();
    const jTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 12), assets.brassMat);
    jTip.rotation.x = Math.PI;
    jTip.position.y = 0.09;
    const jBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.46, 16), assets.rubberMat);
    jBody.position.y = 0.38;
    jockey.add(jTip, jBody);
    jockey.position.set(0, 0.16, 0.68);
    tagPart(jockey, 'Sliding Brass Jockey', 'Gently taps the manganin wire to locate the zero-deflection balance point.', interactables);
    group.add(jockey);

    const galvo = buildAnalogMeter(assets, 'G', -30, 30, '#0f766e');
    galvo.group.position.set(0, 0, -0.78);
    tagPart(galvo.group, 'Center-Zero Galvanometer', 'Shows zero deflection when R/X = l/(100−l).', interactables);
    group.add(galvo.group);

    const rBox = buildResistanceBox(assets, 'R-BOX');
    rBox.position.set(-1.28, 0, -0.78);
    tagPart(rBox, 'Known Resistance Box (R)', 'Connected in the left gap of the metre bridge.', interactables);
    group.add(rBox);

    const coil1 = buildBobbinCoil(assets, 0xb45309, id === 'phy-exp-2' ? 1.24 : 0.98, -0.78);
    const coil2 = buildBobbinCoil(assets, 0x0ea5e9, 1.72, -0.78);
    if (id === 'phy-exp-2') {
      tagPart(coil1.group, 'Unknown Wire Coil X (L = 25 cm)', 'Mean X = 2.68 Ω, D = 0.035 cm, ρ = 1.03 × 10⁻⁴ Ω·cm.', interactables);
      group.add(coil1.group);
      // Small brass screw gauge prop beside the coil
      const sg = new THREE.Group();
      sg.position.set(1.9, 0.06, -0.2);
      const uFrame = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 10, 20, Math.PI), assets.chromeMat);
      uFrame.rotation.z = Math.PI / 2;
      const thimble = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 14), assets.brassMat);
      thimble.rotation.z = Math.PI / 2;
      thimble.position.set(0.24, 0, 0);
      sg.add(uFrame, thimble);
      tagPart(sg, 'Screw Gauge (LC 0.001 cm)', 'Used to measure diameter D = 0.035 cm of the unknown wire.', interactables);
      group.add(sg);
    } else {
      coil1.group.scale.setScalar(0.84);
      coil2.group.scale.setScalar(0.84);
      tagPart(coil1.group, 'Resistance Coil r₁ (1.24 Ω)', 'First resistor tested individually, in series, and in parallel.', interactables);
      tagPart(coil2.group, 'Resistance Coil r₂ (1.51 Ω)', 'Second resistor combined with r₁.', interactables);
      group.add(coil1.group, coil2.group);
    }

    group.add(
      buildWire(new THREE.Vector3(-1.75, 0.16, 0.25), new THREE.Vector3(-1.6, 0.35, -0.58), 0.06, 0xdc2626),
      buildWire(new THREE.Vector3(1.75, 0.16, 0.25), new THREE.Vector3(1.5, 0.22, -0.58), 0.06, 0x0f172a)
    );

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        if (id === 'phy-exp-2') {
          const r = Number(state.knownR ?? 4);
          const j = Number(state.jockey ?? 60);
          const res = computeMeterBridge(r, 2.68, j);
          jockey.position.x = -1.7 + (j / 100) * 3.4;
          galvo.setValue(res.deflection);
        } else {
          const r = Number(state.knownR ?? 2.2);
          const mode = String(state.mode ?? 'series');
          const targetMap: Record<string, number> = { r1: 1.24, r2: 1.51, series: 2.75, parallel: 0.68 };
          const x = targetMap[mode] ?? 2.75;
          const j = Number(state.jockey ?? 45);
          const res = computeMeterBridge(r, x, j);
          jockey.position.x = -1.7 + (j / 100) * 3.4;
          galvo.setValue(res.deflection);
          // Highlight active coils cleanly by positioning
          coil1.group.visible = mode !== 'r2';
          coil2.group.visible = mode !== 'r1';
          if (mode === 'series') {
            coil1.group.position.set(1.0, 0, -0.78);
            coil2.group.position.set(1.62, 0, -0.78);
          } else if (mode === 'parallel') {
            coil1.group.position.set(1.28, 0, -0.6);
            coil2.group.position.set(1.28, 0, -1.02);
          } else {
            coil1.group.position.set(1.28, 0, -0.78);
            coil2.group.position.set(1.28, 0, -0.78);
          }
        }
      },
    };
  }

  // -------------------- EXP 4: GALVO HALF-DEFLECTION --------------------
  if (id === 'phy-exp-4') {
    const galvo = buildAnalogMeter(assets, 'G', -30, 30, '#0f766e');
    galvo.group.position.set(0, 0, -0.6);
    tagPart(galvo.group, 'Weston Galvanometer (G = 70.8 Ω)', 'Figure of merit k = 2.19 × 10⁻⁵ A/div.', interactables);
    group.add(galvo.group);

    const rBox = buildResistanceBox(assets, 'HIGH-R');
    rBox.position.set(-1.35, 0, 0.25);
    const sBox = buildResistanceBox(assets, 'SHUNT-S');
    sBox.position.set(1.35, 0, 0.25);
    tagPart(rBox, 'High Resistance Box (0–10,000 Ω)', 'Always introduce large R initially before closing K₁.', interactables);
    tagPart(sBox, 'Shunt Resistance Box (0–500 Ω)', 'Adjusted until deflection drops to exactly θ/2.', interactables);
    group.add(rBox, sBox);

    const key1 = buildPlugKey(assets, 'K₁');
    key1.group.position.set(-0.6, 0, 0.78);
    const key2 = buildPlugKey(assets, 'K₂');
    key2.group.position.set(0.6, 0, 0.78);
    tagPart(key1.group, 'Main Key K₁', 'Controls current from the 3 V cell.', interactables);
    tagPart(key2.group, 'Shunt Key K₂', 'Introduces shunt resistance S in parallel across G.', interactables);
    group.add(key1.group, key2.group);

    group.add(
      buildWire(new THREE.Vector3(-0.9, 0.35, 0.15), new THREE.Vector3(-0.26, 0.2, -0.35), 0.06, 0xdc2626),
      buildWire(new THREE.Vector3(0.9, 0.35, 0.15), new THREE.Vector3(0.26, 0.2, -0.35), 0.06, 0x0f172a),
      buildWire(new THREE.Vector3(-0.82, 0.12, 0.78), new THREE.Vector3(-1.1, 0.22, 0.45), 0.04, 0xdc2626),
      buildWire(new THREE.Vector3(0.82, 0.12, 0.78), new THREE.Vector3(1.1, 0.22, 0.45), 0.04, 0x0f172a)
    );

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const r = Number(state.highR ?? 4500);
        const s = Number(state.shuntS ?? 70);
        const k1 = Boolean(state.key1Closed ?? true);
        const k2 = Boolean(state.key2Closed ?? false);
        const res = computeGalvanometerMerit(3.0, r, s, k1, k2);
        key1.setClosed(k1);
        key2.setClosed(k2);
        galvo.setValue(res.theta);
      },
    };
  }

  // -------------------- EXP 5: GALVO CONVERTED TO AMMETER --------------------
  if (id === 'phy-exp-5') {
    const galvo = buildAnalogMeter(assets, 'G', 0, 30, '#0f766e');
    galvo.group.position.set(-0.62, 0, -0.5);
    const refAmmeter = buildAnalogMeter(assets, 'A', 0, 3, '#0284c7');
    refAmmeter.group.position.set(0.68, 0, -0.5);
    tagPart(galvo.group, 'Converted Galvanometer', 'Shows θ divisions where each division = 0.1 A (k′ = I₀/N₀).', interactables);
    tagPart(refAmmeter.group, 'Reference Ammeter (0–3 A)', 'Verifies accuracy of the converted galvanometer.', interactables);
    group.add(galvo.group, refAmmeter.group);

    // Thick parallel shunt wire loop across the galvanometer terminals
    const shuntWire = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.022, 10, 28, Math.PI),
      assets.copperMat
    );
    shuntWire.rotation.x = Math.PI / 2;
    shuntWire.position.set(-0.62, 0.16, 0.06);
    tagPart(shuntWire, 'Shunt Wire (S = 0.0155 Ω)', '60.8 cm constantan wire connected in parallel with G.', interactables);
    group.add(shuntWire);

    const rheo = buildRheostat(assets, 0.05, 0.72);
    tagPart(rheo.group, 'Rheostat', 'Varies test current I from 0 to 3 A.', interactables);
    group.add(rheo.group);

    const battery = buildBatteryEliminator(assets, -1.6, 0.55);
    group.add(battery);

    group.add(
      buildWire(new THREE.Vector3(-0.36, 0.2, -0.25), new THREE.Vector3(0.42, 0.2, -0.25), 0.05, 0xdc2626),
      buildWire(new THREE.Vector3(0.94, 0.2, -0.25), new THREE.Vector3(0.73, 0.2, 0.72), 0.06, 0x0f172a),
      buildWire(new THREE.Vector3(-1.3, 0.2, 0.85), new THREE.Vector3(-0.88, 0.2, -0.25), 0.06, 0xdc2626)
    );

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const range = Number(state.rangeA ?? 3.0);
        const curr = Number(state.currentA ?? 0.7);
        const res = computeGalvoToAmmeter(range, curr);
        galvo.setValue(res.deflection);
        refAmmeter.setValue(Math.min(3, curr));
        rheo.slider.position.x = -0.5 + (Math.min(3, curr) / 3) * 1.0;
      },
    };
  }

  // -------------------- EXP 6, 7, 9, 10: OPTICAL BENCH --------------------
  if (id === 'phy-exp-6' || id === 'phy-exp-7' || id === 'phy-exp-9' || id === 'phy-exp-10') {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.56), assets.woodMat);
    bench.position.y = 0.24;
    bench.castShadow = true;
    bench.receiveShadow = true;
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.72), assets.ironMat);
    leg1.position.set(-2.1, 0.1, 0);
    const leg2 = leg1.clone();
    leg2.position.x = 2.1;
    const scaleTex = createRulerScaleTexture(assets.maxAniso, 100);
    const scale = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.12), new THREE.MeshStandardMaterial({ map: scaleTex }));
    scale.position.set(0, 0.24, 0.285);
    addContactShadow(group, assets.contactShadowTex, 2.6, 0.55, 0, 0);
    tagPart(bench, 'Graduated Optical Bench', 'Aligns uprights coaxially with half-metre scale markings.', interactables);
    group.add(bench, leg1, leg2, scale);

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.06 });

    const makeLensUpright = (isConcave: boolean, isMirror: boolean, label: string, detail: string) => {
      const g = new THREE.Group();
      g.position.set(0, 0.31, 0);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.42), assets.ironMat);
      stand.position.y = 0.07;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 14), assets.brassMat);
      post.position.y = 0.38;

      let optic: THREE.Mesh;
      if (isConcave) {
        // Authentic biconcave profile (thin waist in middle, thick rim)
        const pts = [
          new THREE.Vector2(0, -0.025),
          new THREE.Vector2(0.18, -0.032),
          new THREE.Vector2(0.36, -0.065),
          new THREE.Vector2(0.45, -0.085),
          new THREE.Vector2(0.45, 0.085),
          new THREE.Vector2(0.36, 0.065),
          new THREE.Vector2(0.18, 0.032),
          new THREE.Vector2(0, 0.025),
        ];
        optic = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshPhysicalMaterial({
          color: 0x67e8f9,
          roughness: 0.05,
          transparent: true,
          opacity: 0.64,
          clearcoat: 1,
        }));
      } else {
        optic = new THREE.Mesh(
          new THREE.CylinderGeometry(0.44, 0.44, isMirror ? 0.07 : 0.11, 32),
          isMirror ? mirrorMat : lensMat
        );
      }
      optic.rotation.z = Math.PI / 2;
      optic.position.y = 0.92;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.028, 12, 32), assets.brassMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.y = 0.92;

      g.add(stand, post, optic, rim);
      tagPart(g, label, detail, interactables);
      return g;
    };

    const objGroup = new THREE.Group();
    const oBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.4), assets.ironMat);
    oBase.position.y = 0.37;
    const oStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 12), assets.chromeMat);
    oStem.position.y = 0.68;
    const oArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.052, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 })
    );
    oArrow.position.y = 1.1;
    objGroup.add(oBase, oStem, oArrow);
    tagPart(objGroup, 'Object Needle O', 'Mounted at distance u from the optical element.', interactables);
    group.add(objGroup);

    const imgGroup = new THREE.Group();
    const iBase = oBase.clone();
    const iPost = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.52, 12), assets.chromeMat);
    iPost.position.y = 0.62;
    const iScreen = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.58), assets.porcelainMat);
    iScreen.position.y = 1.18;
    const iArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.35 })
    );
    iArrow.rotation.z = Math.PI;
    iArrow.position.y = 1.06;
    imgGroup.add(iBase, iPost, iScreen, iArrow);
    tagPart(imgGroup, 'Image Needle / Screen', 'Locates parallax-free real inverted image position.', interactables);
    group.add(imgGroup);

    const el1 = makeLensUpright(
      false,
      id === 'phy-exp-6',
      id === 'phy-exp-6' ? 'Concave Mirror (f = −10.5 cm)' : 'Convex Lens L₁',
      id === 'phy-exp-6' ? 'Forms inverted real image when u > f.' : 'Primary converging glass lens.'
    );
    group.add(el1);

    let el2: THREE.Group | null = null;
    if (id === 'phy-exp-7') {
      el2 = makeLensUpright(false, true, 'Convex Mirror M (f = 6.9 cm)', 'Reflects rays back along radius of curvature R = 13.8 cm.');
      group.add(el2);
    } else if (id === 'phy-exp-10') {
      el2 = makeLensUpright(true, false, 'Concave Lens L₂ (f ≈ −17 cm)', 'Diverges converging beam from L₁, shifting image from I to I′.');
      group.add(el2);
    }

    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, 1.23, 0), new THREE.Vector3(0, 1.23, 0),
      new THREE.Vector3(0, 1.23, 0), new THREE.Vector3(1, 0.92, 0),
      new THREE.Vector3(-1, 1.23, 0), new THREE.Vector3(0, 0.92, 0),
      new THREE.Vector3(0, 0.92, 0), new THREE.Vector3(1, 0.92, 0),
    ]);
    const rays = new THREE.LineSegments(rayGeo, new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.92 }));
    group.add(rays);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const pos = rayGeo.attributes.position as THREE.BufferAttribute;
        if (id === 'phy-exp-6' || id === 'phy-exp-9') {
          const u = Number(state.objectU ?? 20);
          const f = id === 'phy-exp-6' ? 10.5 : 10.1;
          const res = id === 'phy-exp-6' ? computeConcaveMirror(u, f) : computeThinLens(u, f);
          const scalePx = 0.048;
          const ox = -Math.min(2.05, res.uCm * scalePx);
          const vx = Math.min(2.05, res.vCm * scalePx);
          el1.position.x = 0;
          objGroup.position.x = ox;
          imgGroup.position.x = id === 'phy-exp-9' ? (res.isReal ? vx : -vx) : (res.isReal ? -vx : vx);
          iArrow.rotation.z = res.isReal ? Math.PI : 0;
          iScreen.visible = res.isReal;
          iArrow.scale.setScalar(Math.min(1.9, Math.max(0.45, res.magnification)));
          const tipY = res.isReal ? 1.23 - 0.24 * Math.min(1.5, res.magnification) : 1.23 + 0.24;
          pos.setXYZ(0, ox, 1.23, 0); pos.setXYZ(1, 0, 1.23, 0);
          pos.setXYZ(2, 0, 1.23, 0); pos.setXYZ(3, imgGroup.position.x, tipY, 0);
          pos.setXYZ(4, ox, 1.23, 0); pos.setXYZ(5, 0, 1.22, 0);
          pos.setXYZ(6, 0, 1.22, 0); pos.setXYZ(7, imgGroup.position.x, tipY, 0);
        } else if (id === 'phy-exp-7') {
          const lPos = Number(state.lensPos ?? 50);
          const mPos = Number(state.mirrorPos ?? 60);
          const lx = (lPos - 50) * 0.06;
          const mx = (mPos - 50) * 0.06;
          const ix = mx + 13.8 * 0.065;
          objGroup.position.x = -1.75;
          el1.position.x = lx;
          if (el2) el2.position.x = mx;
          imgGroup.position.x = Math.min(2.15, ix);
          iScreen.visible = false;
          pos.setXYZ(0, -1.75, 1.23, 0); pos.setXYZ(1, lx, 1.38, 0);
          pos.setXYZ(2, lx, 1.38, 0); pos.setXYZ(3, mx, 1.28, 0);
          pos.setXYZ(4, -1.75, 1.23, 0); pos.setXYZ(5, lx, 1.08, 0);
          pos.setXYZ(6, mx, 1.28, 0); pos.setXYZ(7, imgGroup.position.x, 1.23, 0);
        } else {
          // phy-exp-10 concave lens combination
          const uDist = Number(state.uDist ?? 6.5);
          const res = computeConcaveLensCombo(uDist, -17.0);
          objGroup.position.x = -1.85;
          el1.position.x = -0.3;
          const l2x = 0.55;
          if (el2) el2.position.x = l2x;
          const ix = Math.min(2.15, l2x + res.vCm * 0.085);
          imgGroup.position.x = ix;
          iScreen.visible = true;
          iArrow.rotation.z = Math.PI;
          pos.setXYZ(0, -1.85, 1.23, 0); pos.setXYZ(1, -0.3, 1.38, 0);
          pos.setXYZ(2, -0.3, 1.38, 0); pos.setXYZ(3, l2x, 1.28, 0);
          pos.setXYZ(4, l2x, 1.28, 0); pos.setXYZ(5, ix, 1.08, 0);
          pos.setXYZ(6, l2x, 1.12, 0); pos.setXYZ(7, ix, 1.08, 0);
        }
        pos.needsUpdate = true;
      },
    };
  }

  // -------------------- EXP 11: GLASS PRISM --------------------
  if (id === 'phy-exp-11') {
    const boardTex = createProtractorBoardTexture(assets.maxAniso);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.14, 3.8),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 })
    );
    board.position.y = 0.07;
    board.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 2.2, 2.2, 0, 0);
    tagPart(board, 'Protractor Drawing Board', 'Measures ∠i, ∠e, and angle of deviation ∠D.', interactables);
    group.add(board);

    const r = 0.82;
    const shape = new THREE.Shape();
    shape.moveTo(0, r);
    shape.lineTo(-r * Math.cos(Math.PI / 6), -r * 0.5);
    shape.lineTo(r * Math.cos(Math.PI / 6), -r * 0.5);
    shape.closePath();

    const prismGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.86, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
    prismGeo.rotateX(-Math.PI / 2);
    prismGeo.translate(0, 0.15, 0);
    const prism = new THREE.Mesh(
      prismGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x60a5fa,
        roughness: 0.05,
        metalness: 0.05,
        transparent: true,
        opacity: 0.42,
        ior: 1.508,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    prism.renderOrder = 4;
    const prismEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(prismGeo, 20),
      new THREE.LineBasicMaterial({ color: 0x1e3a5f, transparent: true, opacity: 0.78 })
    );
    prismEdges.renderOrder = 5;
    tagPart(prism, 'Equilateral Glass Prism (A = 60°)', 'D_m = 37.8° at ∠i = 45°, μ = 1.5077.', interactables);
    group.add(prism, prismEdges);

    const mkBeam = (hex: number, radius = 0.016) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 1, 10),
        new THREE.MeshBasicMaterial({ color: hex })
      );
      m.renderOrder = 6;
      group.add(m);
      return m;
    };
    const orientBeam = (mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const dir = new THREE.Vector3().subVectors(b, a);
      mesh.position.copy(mid);
      mesh.scale.set(1, dir.length(), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    };

    const incBeam = mkBeam(0xd97706, 0.02);
    const intBeam = mkBeam(0x334155, 0.016);
    const rainbow = [0xef4444, 0xf97316, 0xeab308, 0x16a34a, 0x0891b2, 0x2563eb, 0x7c3aed];
    const emBeams = rainbow.map((hex) => mkBeam(hex, 0.015));

    const laserBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    laserBlock.position.set(-1.6, 0.29, 0.2);
    tagPart(laserBlock, 'Incident Ray Box', 'Sweeps angle of incidence ∠i between 30° and 65°.', interactables);
    group.add(laserBlock);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const iDeg = Number(state.incidence ?? 45);
        const n = Number(state.refractiveIndex ?? 1.508);
        const disperse = Boolean(state.dispersion ?? true);
        const res = computePrism(iDeg, n);
        const entry = new THREE.Vector3(-0.38, 0.56, 0.04);
        const exit = new THREE.Vector3(0.38, 0.56, 0.04);
        const incAng = Math.PI + Math.PI / 6 - ((iDeg - 45) * Math.PI) / 180 * 0.7;
        const src = new THREE.Vector3(entry.x + Math.cos(incAng) * 1.45, 0.56, entry.z - Math.sin(incAng) * 1.45);
        laserBlock.position.set(src.x, 0.29, src.z);
        laserBlock.lookAt(entry.x, 0.29, entry.z);
        orientBeam(incBeam, src, entry);
        orientBeam(intBeam, entry, exit);
        const baseDevRad = (res.deviationDeg * Math.PI) / 180;
        emBeams.forEach((beam, idx) => {
          beam.visible = disperse || idx === 2;
          const spread = disperse ? (idx - 3) * 0.07 : 0;
          const ang = -baseDevRad * 0.55 - spread;
          const end = new THREE.Vector3(exit.x + Math.cos(ang) * 1.65, 0.56, exit.z - Math.sin(ang) * 1.65);
          orientBeam(beam, exit, end);
        });
      },
    };
  }

  // -------------------- EXP 13: P–N JUNCTION DIODE --------------------
  if (id === 'phy-exp-13') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.14, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58 })
    );
    board.position.y = 0.07;
    board.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 1.85, 1.15, 0, 0);
    group.add(board);

    const diodeGroup = new THREE.Group();
    diodeGroup.position.set(0, 0.72, 0.25);
    const pBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
    pBlock.position.x = -0.38;
    const nBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }));
    nBlock.position.x = 0.38;
    const depletion = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.435, 0.435),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.78, roughness: 0.2 })
    );
    const glassEnvelope = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.62, 28), assets.glassMat);
    glassEnvelope.rotation.z = Math.PI / 2;
    glassEnvelope.renderOrder = 4;
    diodeGroup.add(pBlock, nBlock, depletion, glassEnvelope);
    tagPart(diodeGroup, 'P–N Junction Diode', 'Depletion region narrows under forward bias and widens under reverse bias.', interactables);
    group.add(diodeGroup);

    const vMeter = buildAnalogMeter(assets, 'V', 0, 1.0, '#dc2626');
    vMeter.group.position.set(-0.95, 0.14, -0.52);
    const aMeter = buildAnalogMeter(assets, 'mA', 0, 10, '#0284c7');
    aMeter.group.position.set(0.95, 0.14, -0.52);
    group.add(vMeter.group, aMeter.group);

    const carriers: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 10),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfef08a : 0xffffff })
      );
      diodeGroup.add(c);
      carriers.push(c);
    }

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec) {
        const bias = state.bias === 'reverse' ? 'reverse' : 'forward';
        const v = Number(state.voltage ?? (bias === 'forward' ? 0.6 : 20));
        const res = computeDiodeVI(v, bias, 'Si');
        depletion.scale.x = res.depletionScale;
        vMeter.setValue(bias === 'forward' ? res.voltageV : res.voltageV / 45);
        aMeter.setValue(bias === 'forward' ? res.current : res.current / 8);
        const speed = bias === 'forward' ? Math.min(2.0, 0.16 + res.current * 0.08) : 0.04;
        carriers.forEach((c, i) => {
          const dir = i % 2 === 0 ? 1 : -1;
          const p = (elapsedSec * speed + i / carriers.length) % 1;
          c.visible = bias === 'forward' && res.current > 0.08;
          c.position.set(dir * (-0.65 + p * 1.3), Math.sin(i * 3) * 0.1, 0.16);
        });
      },
    };
  }

  // -------------------- ACT 3: HOUSEHOLD 3-BULB PARALLEL CIRCUIT --------------------
  if (id === 'phy-act-3') {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 2.35), assets.woodMat);
    panel.position.y = 0.08;
    panel.castShadow = true;
    panel.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 2.3, 1.35, 0, 0);
    tagPart(panel, 'Household Wiring Board', '220 V, 50 Hz parallel distribution board with switches and mains fuse.', interactables);
    group.add(panel);

    // Live (red) and Neutral (black) bus rails
    const liveBus = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.6, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
    liveBus.rotation.z = Math.PI / 2;
    liveBus.position.set(0.15, 0.2, 0.78);
    const neutralBus = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.6, 12), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }));
    neutralBus.rotation.z = Math.PI / 2;
    neutralBus.position.set(0.15, 0.2, -0.78);
    group.add(liveBus, neutralBus);

    // Glass cartridge fuse in live line
    const fuseGroup = new THREE.Group();
    fuseGroup.position.set(-1.55, 0.24, 0.78);
    const fuseGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 16), assets.glassMat);
    fuseGlass.rotation.z = Math.PI / 2;
    const fCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.08, 16), assets.brassMat);
    fCapL.rotation.z = Math.PI / 2;
    fCapL.position.x = -0.18;
    const fCapR = fCapL.clone();
    fCapR.position.x = 0.18;
    const fuseWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.6 })
    );
    fuseWire.rotation.z = Math.PI / 2;
    fuseGroup.add(fuseGlass, fCapL, fCapR, fuseWire);
    tagPart(fuseGroup, 'Mains Fuse Wire F', 'Connected in series with the live lead L₁ to protect appliances.', interactables);
    group.add(fuseGroup);

    const bulbDefs = [
      { key: 'bulb20', label: '20 W', x: -0.65, r: 0.22 },
      { key: 'bulb50', label: '50 W', x: 0.35, r: 0.28 },
      { key: 'bulb100', label: '100 W', x: 1.35, r: 0.34 },
    ];
    const bulbHandles = bulbDefs.map((b, idx) => {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.24, 20), assets.brassMat);
      socket.position.set(b.x, 0.28, -0.25);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xfff8dc,
        emissive: 0xffa500,
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.72,
        roughness: 0.08,
        clearcoat: 1,
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(b.r, 24, 20), glassMat);
      globe.position.set(b.x, 0.48 + b.r * 0.75, -0.25);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.65, 18, 14), haloMat);
      innerGlow.position.set(b.x, 0.48 + b.r * 0.72, -0.25);
      const filMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
      const filament = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.3, 0.018, 8, 16, Math.PI), filMat);
      filament.position.set(b.x, 0.48 + b.r * 0.65, -0.25);

      const swBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.42), assets.porcelainMat);
      swBase.position.set(b.x, 0.2, 0.38);
      const swToggle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 }));
      swToggle.position.set(b.x, 0.28, 0.38);

      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.2),
        new THREE.MeshBasicMaterial({ map: createLabelTexture(assets.maxAniso, b.label, `SWITCH S${idx + 1}`, '#b45309') })
      );
      lbl.rotation.x = -Math.PI / 2;
      lbl.position.set(b.x, 0.165, 1.0);

      const pLight = new THREE.PointLight(0xffb703, 0, 2.8);
      pLight.position.set(b.x, 0.78, -0.25);

      // Branch wires
      const wLive = buildWire(new THREE.Vector3(b.x, 0.2, 0.78), new THREE.Vector3(b.x, 0.22, 0.56), 0.02, 0xdc2626);
      const wMid = buildWire(new THREE.Vector3(b.x, 0.22, 0.18), new THREE.Vector3(b.x, 0.25, -0.1), 0.02, 0xdc2626);
      const wNeut = buildWire(new THREE.Vector3(b.x, 0.25, -0.4), new THREE.Vector3(b.x, 0.2, -0.78), 0.02, 0x0f172a);

      tagPart(globe, `${b.label} Filament Bulb`, `Connected in parallel with switch S${idx + 1} in series with live wire.`, interactables);
      group.add(socket, globe, innerGlow, filament, swBase, swToggle, lbl, pLight, wLive, wMid, wNeut);
      return { key: b.key, glassMat, haloMat, filMat, swToggle, pLight, power: b.label === '20 W' ? 20 : b.label === '50 W' ? 50 : 100 };
    });

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const fuseOk = Boolean(state.fuseIntact ?? true);
        fuseWire.visible = fuseOk;
        const b1 = Boolean(state.bulb20);
        const b2 = Boolean(state.bulb50);
        const b3 = Boolean(state.bulb100);
        computeHouseholdCircuit(b1, b2, b3, fuseOk);
        bulbHandles.forEach((h) => {
          const swOn = Boolean(state[h.key]);
          const lit = swOn && fuseOk;
          h.swToggle.rotation.x = swOn ? -0.35 : 0.35;
          h.glassMat.color.setHex(lit ? 0xffd166 : 0xf1f5f9);
          h.glassMat.emissiveIntensity = lit ? (h.power === 100 ? 1.85 : h.power === 50 ? 1.35 : 0.85) : 0;
          h.haloMat.opacity = lit ? (h.power === 100 ? 0.88 : h.power === 50 ? 0.68 : 0.48) : 0;
          h.filMat.color.setHex(lit ? 0xffffff : 0x475569);
          h.pLight.intensity = lit ? (h.power === 100 ? 2.2 : h.power === 50 ? 1.4 : 0.8) : 0;
        });
      },
    };
  }

  // -------------------- ACT 4 & 6: CIRCUIT ASSEMBLY & FAULTY OPEN CIRCUIT --------------------
  if (id === 'phy-act-4' || id === 'phy-act-6') {
    const battery = buildBatteryEliminator(assets, -1.38, -0.58);
    const ammeter = buildAnalogMeter(assets, 'A', 0, 3, '#0284c7');
    ammeter.group.position.set(-0.22, 0, -0.62);
    const voltmeter = buildAnalogMeter(assets, 'V', 0, 5, '#dc2626');
    voltmeter.group.position.set(1.02, 0, -0.62);
    const rheo = buildRheostat(assets, -0.82, 0.68);
    const key = buildPlugKey(assets, 'K');
    key.group.position.set(0.24, 0, 0.68);
    const coil = buildBobbinCoil(assets, 0xb45309, 1.18, 0.68);

    tagPart(ammeter.group, 'Ammeter (Series)', 'Measures circuit current; must sit in series.', interactables);
    tagPart(voltmeter.group, 'Voltmeter (Parallel)', 'Measures potential difference across the coil.', interactables);
    tagPart(coil.group, 'Resistance Coil', 'Target component under measurement.', interactables);
    group.add(battery, ammeter.group, voltmeter.group, rheo.group, key.group, coil.group);

    // Series loop wires
    const seriesWires = [
      buildWire(new THREE.Vector3(-1.08, 0.2, -0.23), new THREE.Vector3(-0.48, 0.2, -0.37), 0.05, 0xdc2626),
      buildWire(new THREE.Vector3(0.04, 0.2, -0.37), new THREE.Vector3(0.94, 0.2, 0.68), 0.08, 0x0f172a),
      buildWire(new THREE.Vector3(-1.68, 0.2, -0.23), new THREE.Vector3(-1.5, 0.2, 0.68), 0.06, 0x0f172a),
      buildWire(new THREE.Vector3(-0.14, 0.2, 0.68), new THREE.Vector3(0.05, 0.14, 0.68), 0.04, 0xdc2626),
    ];
    const parallelWires = [
      buildWire(new THREE.Vector3(0.76, 0.2, -0.37), new THREE.Vector3(0.94, 0.2, 0.68), 0.05, 0x2563eb),
      buildWire(new THREE.Vector3(1.28, 0.2, -0.37), new THREE.Vector3(1.42, 0.2, 0.68), 0.05, 0x0f172a),
    ];
    const faultyWire = buildWire(new THREE.Vector3(0.76, 0.2, -0.37), new THREE.Vector3(-0.2, 0.55, 0.1), 0.14, 0xf59e0b);

    seriesWires.forEach((w) => group.add(w));
    parallelWires.forEach((w) => group.add(w));
    group.add(faultyWire);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const keyOn = Boolean(state.keyClosed ?? true);
        key.setClosed(keyOn);
        if (id === 'phy-act-4') {
          const stage = String(state.stage ?? 'complete');
          seriesWires.forEach((w) => (w.visible = true));
          parallelWires.forEach((w) => (w.visible = stage !== 'series'));
          faultyWire.visible = false;
          const active = stage === 'complete' && keyOn;
          ammeter.setValue(active ? 1.45 : 0);
          voltmeter.setValue(active ? 2.4 : 0);
        } else {
          const fixed = Boolean(state.corrected);
          seriesWires.forEach((w) => (w.visible = fixed));
          parallelWires.forEach((w) => (w.visible = fixed));
          faultyWire.visible = !fixed;
          const active = fixed && keyOn;
          ammeter.setValue(active ? 1.4 : 0);
          voltmeter.setValue(active ? 2.3 : 0);
        }
      },
    };
  }

  // -------------------- ACT 8: IDENTIFY ELECTRONIC COMPONENTS --------------------
  if (id === 'phy-act-8') {
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(3.9, 0.1, 2.35),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
    );
    mat.position.y = 0.05;
    mat.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 2.15, 1.35, 0, 0);
    group.add(mat);

    const meter = buildAnalogMeter(assets, 'mA', -30, 30, '#0f766e');
    meter.group.position.set(0, 0.1, -0.62);
    tagPart(meter.group, 'Multimeter (mA Range)', 'Tests unidirectional conduction, capacitor decay, and polarity.', interactables);
    group.add(meter.group);

    // Highlight ring under active component
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.34, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 0.112, 0.52);
    group.add(halo);

    // 6 distinct authentic 3D components on tray
    const slots: Record<string, THREE.Group> = {};
    const makeSlot = (key: string, x: number, name: string, detail: string) => {
      const g = new THREE.Group();
      g.position.set(x, 0.1, 0.52);
      tagPart(g, name, detail, interactables);
      group.add(g);
      slots[key] = g;
      return g;
    };

    // Carbon Resistor (4 bands)
    const rG = makeSlot('resistor', -1.5, 'Carbon Resistor', '2 terminals; conducts steadily in both forward and reverse directions.');
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 18), new THREE.MeshStandardMaterial({ color: 0xe7c697, roughness: 0.55 }));
    rBody.rotation.z = Math.PI / 2;
    rBody.position.y = 0.18;
    [0x92400e, 0x0f172a, 0xdc2626, 0xd97706].forEach((c, i) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.035, 18), new THREE.MeshStandardMaterial({ color: c }));
      band.rotation.z = Math.PI / 2;
      band.position.set(-0.12 + i * 0.08, 0.18, 0);
      rG.add(band);
    });
    const rLead = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), assets.chromeMat);
    rLead.rotation.z = Math.PI / 2;
    rLead.position.y = 0.18;
    [-0.31, 0.31].forEach((lx) => {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), assets.chromeMat);
      drop.position.set(lx, 0.09, 0);
      rG.add(drop);
    });
    rG.add(rBody, rLead);

    // Electrolytic Capacitor
    const cG = makeSlot('capacitor', -0.9, 'Electrolytic Capacitor', '2 terminals; shows initial high deflection that decays to zero under DC.');
    const cCan = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 20), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 }));
    cCan.position.y = 0.24;
    const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 20), assets.chromeMat);
    cTop.position.y = 0.425;
    [-0.05, 0.05].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), assets.chromeMat);
      leg.position.set(lx, 0.08, 0);
      cG.add(leg);
    });
    cG.add(cCan, cTop);

    // P-N Diode
    const dG = makeSlot('diode', -0.3, 'P–N Junction Diode', '2 terminals; unidirectional conduction, emits no light.');
    const dBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 18), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    dBody.rotation.z = Math.PI / 2;
    dBody.position.y = 0.18;
    const dBand = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.06, 18), assets.chromeMat);
    dBand.rotation.z = Math.PI / 2;
    dBand.position.set(0.11, 0.18, 0);
    const dLead = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), assets.chromeMat);
    dLead.rotation.z = Math.PI / 2;
    dLead.position.y = 0.18;
    [-0.3, 0.3].forEach((lx) => {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), assets.chromeMat);
      drop.position.set(lx, 0.09, 0);
      dG.add(drop);
    });
    dG.add(dBody, dBand, dLead);

    // LED
    const lG = makeSlot('led', 0.3, 'LED (Light Emitting Diode)', '2 terminals; conducts one way and emits bright visible light.');
    const ledMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0, transparent: true, opacity: 0.85, roughness: 0.1 });
    const lDome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), ledMat);
    lDome.position.y = 0.32;
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.18, 20), ledMat);
    lBase.position.y = 0.23;
    const ledLight = new THREE.PointLight(0xff4444, 0, 1.4);
    ledLight.position.set(0, 0.42, 0);
    [-0.045, 0.045].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.18, 8), assets.chromeMat);
      leg.position.set(lx, 0.09, 0);
      lG.add(leg);
    });
    lG.add(lDome, lBase, ledLight);

    // Solid capped D-shaped Transistor (TO-92, 3 legs)
    const tG = makeSlot('transistor', 0.9, 'Transistor (TO-92)', '3 terminals representing Emitter (E), Base (B), and Collector (C).');
    const tShape = new THREE.Shape();
    tShape.absarc(0, 0, 0.13, 0, Math.PI, false);
    tShape.lineTo(0.13, -0.04);
    tShape.lineTo(-0.13, -0.04);
    tShape.closePath();
    const tGeo = new THREE.ExtrudeGeometry(tShape, { depth: 0.26, bevelEnabled: false });
    tGeo.rotateX(-Math.PI / 2);
    tGeo.translate(0, 0.16, 0);
    const tBody = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42 }));
    [-0.065, 0, 0.065].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8), assets.chromeMat);
      leg.position.set(lx, 0.1, 0.02);
      tG.add(leg);
    });
    tG.add(tBody);

    // IC DIP-8 (8 pins)
    const iG = makeSlot('ic', 1.5, 'Integrated Circuit (DIP-8)', 'Multi-terminal chip package (>3 legs) with 8 pins.');
    const iBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.28), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48 }));
    iBody.position.y = 0.12;
    for (let p = 0; p < 4; p++) {
      const px = -0.15 + p * 0.1;
      [-0.16, 0.16].forEach((pz) => {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.03), assets.chromeMat);
        pin.position.set(px, 0.06, pz);
        iG.add(pin);
      });
    }
    iG.add(iBody);

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec) {
        const comp = String(state.component ?? 'led');
        const rev = Boolean(state.reversed);
        Object.entries(slots).forEach(([k, g]) => {
          const active = k === comp;
          g.position.y = active ? 0.16 + Math.sin(elapsedSec * 3) * 0.01 : 0.1;
          if (active) halo.position.x = g.position.x;
        });

        let reading = 0;
        if (comp === 'resistor') reading = rev ? -20 : 20;
        else if (comp === 'capacitor') {
          const decay = Math.exp(-((elapsedSec % 3.0) * 1.8));
          reading = (rev ? -26 : 26) * decay;
        } else if (comp === 'diode' || comp === 'led') {
          reading = rev ? 0 : 22;
        } else if (comp === 'transistor') {
          reading = rev ? 0 : 14;
        } else {
          reading = 0;
        }
        meter.setValue(reading);
        const ledLit = comp === 'led' && !rev;
        ledMat.emissiveIntensity = ledLit ? 1.8 : 0;
        ledLight.intensity = ledLit ? 1.4 : 0;
      },
    };
  }

  // -------------------- ACT 11: TWO POLAROIDS --------------------
  if (id === 'phy-act-11') {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.65), assets.woodMat);
    rail.position.y = 0.06;
    rail.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 2.35, 0.55, 0, 0);
    group.add(rail);

    // Lamp source
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.45, 20), assets.ironMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(-1.85, 0.85, 0);
    const bulbGlow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    bulbGlow.position.set(-1.6, 0.85, 0);
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 12), assets.chromeMat);
    lampPost.position.set(-1.85, 0.42, 0);
    tagPart(lamp, 'Unpolarised Light Source', 'Emits light vibrating equally in all transverse planes.', interactables);
    group.add(lamp, bulbGlow, lampPost);

    const makePolaroidFrame = (x: number, label: string, detail: string) => {
      const stand = new THREE.Group();
      stand.position.set(x, 0.85, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 12), assets.brassMat);
      post.position.y = -0.52;
      const rotGroup = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.038, 12, 32), assets.ironMat);
      ring.rotation.y = Math.PI / 2;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.44, 0.02, 32),
        new THREE.MeshPhysicalMaterial({ color: 0x334155, transparent: true, opacity: 0.48, roughness: 0.15 })
      );
      disc.rotation.z = Math.PI / 2;
      // Parallel transmission axis bars
      for (let i = -3; i <= 3; i++) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.76 * Math.cos((i / 4) * 1.1), 0.012),
          new THREE.MeshBasicMaterial({ color: 0x0f172a })
        );
        line.position.z = i * 0.1;
        rotGroup.add(line);
      }
      rotGroup.add(ring, disc);
      stand.add(post, rotGroup);
      tagPart(stand, label, detail, interactables);
      group.add(stand);
      return rotGroup;
    };

    makePolaroidFrame(-0.55, 'Polariser P₁', 'Fixes transmitted light to a vertical plane of vibration.');
    const p2Rot = makePolaroidFrame(0.65, 'Analyser P₂ (Rotatable)', 'Rotate to test Malus’s Law: I = I₀ cos²θ.');

    // Screen showing transmitted light brightness
    const screenMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.92), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    screen.position.set(1.85, 0.85, 0);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32), screenMat);
    spot.rotation.y = -Math.PI / 2;
    spot.position.set(1.8, 0.85, 0);
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 12), assets.ironMat);
    sPost.position.set(1.85, 0.3, 0);
    tagPart(screen, 'Viewing Screen', 'Brightest when θ = 0° (parallel); dark when θ = 90° (crossed).', interactables);
    group.add(screen, spot, sPost);

    // Beam cylinders
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.05, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 }));
    b1.rotation.z = Math.PI / 2;
    b1.position.set(-1.08, 0.85, 0);
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.2, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.35 }));
    b2.rotation.z = Math.PI / 2;
    b2.position.set(0.05, 0.85, 0);
    const b3Mat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.35 });
    const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 14), b3Mat);
    b3.rotation.z = Math.PI / 2;
    b3.position.set(1.22, 0.85, 0);
    group.add(b1, b2, b3);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const angle = Number(state.angleDeg ?? 0);
        const res = computePolarisation(angle);
        p2Rot.rotation.x = (angle * Math.PI) / 180;
        const c = Math.round(res.transmitted * 255);
        screenMat.color.setRGB(c / 255, (c * 0.94) / 255, (c * 0.55) / 255);
        b3Mat.opacity = 0.02 + res.transmitted * 0.38;
      },
    };
  }

  // -------------------- ACT 12: RAZOR-BLADE SINGLE-SLIT DIFFRACTION --------------------
  const rail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 0.72), assets.woodMat);
  rail.position.y = 0.06;
  rail.receiveShadow = true;
  addContactShadow(group, assets.contactShadowTex, 2.45, 0.55, 0, 0);
  group.add(rail);

  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.62, 18), assets.ironMat);
  laser.rotation.z = Math.PI / 2;
  laser.position.set(-1.75, 0.78, 0);
  const laserStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.28), assets.ironMat);
  laserStand.position.set(-1.75, 0.42, 0);
  tagPart(laser, 'Monochromatic Red Laser', 'Placed ~20 cm before the razor-blade slit for crisp fringes.', interactables);
  group.add(laser, laserStand);

  // Microscope glass slide + black paper + two facing razor blades
  const slitGroup = new THREE.Group();
  slitGroup.position.set(-0.5, 0.78, 0);
  const slideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.85, 0.66), assets.glassMat);
  const blackMaskL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.85, 0.24), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
  blackMaskL.position.z = -0.21;
  const blackMaskR = blackMaskL.clone();
  blackMaskR.position.z = 0.21;
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.18), assets.chromeMat);
  bladeL.position.z = -0.11;
  const bladeR = bladeL.clone();
  bladeR.position.z = 0.11;
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.38), assets.ironMat);
  sBase.position.y = -0.5;
  slitGroup.add(slideGlass, blackMaskL, blackMaskR, bladeL, bladeR, sBase);
  tagPart(slitGroup, 'Razor-Blade Thin Slit', 'Two sharp blades taped over black paper & glass slide.', interactables);
  group.add(slitGroup);

  // Dynamic diffraction fringe screen canvas
  const fringeCanvas = document.createElement('canvas');
  fringeCanvas.width = 512;
  fringeCanvas.height = 128;
  drawDiffractionCanvas(fringeCanvas, 0.14, 0.5);
  const fringeTex = new THREE.CanvasTexture(fringeCanvas);
  fringeTex.colorSpace = THREE.SRGBColorSpace;

  const screenGroup = new THREE.Group();
  screenGroup.position.set(1.55, 0.78, 0);
  const screenBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 1.48), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
  const fringePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.68), new THREE.MeshBasicMaterial({ map: fringeTex }));
  fringePlane.rotation.y = -Math.PI / 2;
  fringePlane.position.x = -0.045;
  const scPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.42), assets.ironMat);
  scPost.position.y = -0.52;
  screenGroup.add(screenBack, fringePlane, scPost);
  tagPart(screenGroup, 'Diffraction Viewing Screen', 'Displays bright central maximum and symmetric secondary maxima.', interactables);
  group.add(screenGroup);

  const laserBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1.0, 10),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  laserBeam.rotation.z = Math.PI / 2;
  laserBeam.position.set(-0.98, 0.78, 0);
  const fanBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.58, 2.0, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
  );
  fanBeam.rotation.z = Math.PI / 2;
  // Flatten vertically so diffraction spreads primarily horizontally across the slit axis
  fanBeam.scale.set(1, 1, 0.28);
  fanBeam.position.set(0.5, 0.78, 0);
  group.add(laserBeam, fanBeam);

  let lastSlit = -1;
  let lastDist = -1;

  return {
    group,
    interactables,
    hasContinuousAnimation: false,
    update(state) {
      const slitMm = Number(state.slitMm ?? 0.14);
      const distM = Number(state.distanceM ?? 0.5);
      const gap = 0.012 + slitMm * 0.24;
      bladeL.position.z = -0.09 - gap * 0.5;
      bladeR.position.z = 0.09 + gap * 0.5;

      const sx = -0.5 + distM * 2.55;
      screenGroup.position.x = Math.min(2.15, sx);
      const beamLen = screenGroup.position.x - -0.5;
      fanBeam.position.x = -0.5 + beamLen * 0.5;
      fanBeam.scale.set(0.18, beamLen / 2.0, 1.0);

      if (Math.abs(slitMm - lastSlit) > 0.001 || Math.abs(distM - lastDist) > 0.001) {
        drawDiffractionCanvas(fringeCanvas, slitMm, distM);
        fringeTex.needsUpdate = true;
        lastSlit = slitMm;
        lastDist = distM;
      }
    },
  };
}

import * as THREE from 'three';
import type { SceneFamily } from '../types/lab';
import {
  FLAME_COLORS,
  computeCalorimetry,
  computeDaniellCell,
  computeKinetics,
  computeTitration,
} from '../simulation/math';
import {
  type SceneSharedAssets,
  addContactShadow,
  buildBeaker,
  buildBunsenBurner,
  buildConicalFlask,
  buildAnalogMeter,
  buildWire,
  tagPart,
} from './helpers';
import {
  createBuretteScaleTexture,
  createCrossPaperTexture,
  createLabelTexture,
} from './textures';

export interface ActiveSceneHandle {
  group: THREE.Group;
  interactables: THREE.Object3D[];
  update: (state: Record<string, number | string | boolean>, elapsedSec: number, dt: number) => void;
  hasContinuousAnimation: boolean;
}

export function buildChemistryScene(
  id: SceneFamily,
  assets: SceneSharedAssets
): ActiveSceneHandle {
  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];

  if (id === 'titration-mohr' || id === 'titration-oxalic') {
    const isOxalic = id === 'titration-oxalic';

    // Retort stand heavy cast-iron base
    const standGroup = new THREE.Group();
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.15), assets.ironMat);
    basePlate.position.set(-0.35, 0.06, 0);
    basePlate.castShadow = true;
    basePlate.receiveShadow = true;
    standGroup.add(basePlate);
    addContactShadow(group, assets.contactShadowTex, 1.25, 0.85, -0.35, 0);

    // Tall stainless steel rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 3.6, 20), assets.chromeMat);
    rod.position.set(-0.88, 1.88, -0.2);
    rod.castShadow = true;
    standGroup.add(rod);

    // Bosshead + clamp arm gripping burette
    const boss = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), assets.ironMat);
    boss.position.set(-0.88, 2.55, -0.2);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 14), assets.chromeMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-0.38, 2.55, -0.1);
    arm.rotation.y = -0.2;
    const clampJaw = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 24), assets.rubberMat);
    clampJaw.rotation.x = Math.PI / 2;
    clampJaw.position.set(0.12, 2.55, 0);
    standGroup.add(boss, arm, clampJaw);
    tagPart(standGroup, 'Retort Stand & Clamp', 'Holds the 50 mL burette strictly vertical above the conical flask.', interactables);
    group.add(standGroup);

    // Graduated 50 mL burette
    const buretteGroup = new THREE.Group();
    buretteGroup.position.set(0.12, 0, 0);

    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.15, 28, 1, true), assets.glassMat);
    bTube.position.y = 2.42;
    bTube.renderOrder = 4;
    buretteGroup.add(bTube);

    // Graduated markings sleeve
    const scaleTex = createBuretteScaleTexture(assets.maxAniso);
    const scaleMat = new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const scaleSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 1.92, 28, 1, true), scaleMat);
    scaleSleeve.position.y = 2.44;
    scaleSleeve.rotation.y = Math.PI * 0.6;
    scaleSleeve.renderOrder = 5;
    buretteGroup.add(scaleSleeve);

    // Tapered glass nozzle + stopcock
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.022, 0.28, 20), assets.glassMat);
    nozzle.position.y = 1.21;
    nozzle.renderOrder = 4;
    const stopcockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16), assets.porcelainMat);
    stopcockBody.rotation.z = Math.PI / 2;
    stopcockBody.position.y = 1.25;
    const stopcockHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.16, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 })
    );
    stopcockHandle.position.set(0.12, 1.25, 0);
    buretteGroup.add(nozzle, stopcockBody, stopcockHandle);

    // Dynamic KMnO4 liquid column inside burette
    const kmno4Mat = new THREE.MeshPhysicalMaterial({
      color: 0x5b0a6e,
      roughness: 0.14,
      metalness: 0.02,
      transparent: true,
      opacity: 0.94,
      clearcoat: 0.9,
    });
    const bLiquidGeo = new THREE.CylinderGeometry(0.082, 0.082, 1.0, 24);
    bLiquidGeo.translate(0, 0.5, 0);
    const bLiquid = new THREE.Mesh(bLiquidGeo, kmno4Mat);
    bLiquid.position.y = 1.38;
    bLiquid.renderOrder = 3;
    buretteGroup.add(bLiquid);
    tagPart(buretteGroup, '50 mL Graduated Burette', 'Filled with dark purple KMnO₄ titrant; read at the upper meniscus.', interactables);
    group.add(buretteGroup);

    // Base under flask: glazed white tile (Mohr) OR tripod + Bunsen burner (Oxalic)
    const flaskY = isOxalic ? 0.56 : 0.16;
    let flameOuter: THREE.Mesh | null = null;
    let flameInner: THREE.Mesh | null = null;
    const steamParts: THREE.Mesh[] = [];

    if (isOxalic) {
      const burner = buildBunsenBurner(assets);
      burner.group.position.set(0.12, 0.0, 0.0);
      burner.group.scale.setScalar(0.62);
      flameOuter = burner.outerFlame;
      flameInner = burner.innerFlame;
      group.add(burner.group);

      // Tripod stand over burner
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 10, 28), assets.ironMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0.12, 0.52, 0);
      group.add(ring);
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + 0.3;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 10), assets.ironMat);
        leg.position.set(0.12 + Math.cos(ang) * 0.44, 0.26, Math.sin(ang) * 0.44);
        leg.rotation.z = Math.cos(ang) * 0.14;
        leg.rotation.x = -Math.sin(ang) * 0.14;
        group.add(leg);
      }
      const gauze = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.76), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75, metalness: 0.4 }));
      gauze.position.set(0.12, 0.54, 0);
      group.add(gauze);
      tagPart(burner.group, 'Bunsen Burner & Tripod', 'Heats oxalic acid to 60–70°C before titration to initiate redox reaction.', interactables);

      // Vapor wisps when hot
      const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), steamMat);
        s.visible = false;
        group.add(s);
        steamParts.push(s);
      }
    } else {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 0.92), assets.porcelainMat);
      tile.position.set(0.12, 0.14, 0);
      tile.receiveShadow = true;
      tile.castShadow = true;
      tagPart(tile, 'Glazed White Tile', 'Provides high contrast background to spot the first permanent faint pink endpoint.', interactables);
      group.add(tile);
    }

    // Conical flask
    const flaskGroup = new THREE.Group();
    flaskGroup.position.set(0.12, flaskY, 0);
    const flask = buildConicalFlask(assets, 0.96, 0.39);
    flaskGroup.add(flask);

    const flaskLiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0ead4,
      roughness: 0.1,
      metalness: 0,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.6,
    });
    const flaskLiquidGeo = new THREE.CylinderGeometry(0.24, 0.36, 0.34, 28);
    flaskLiquidGeo.translate(0, 0.18, 0);
    const flaskLiquid = new THREE.Mesh(flaskLiquidGeo, flaskLiquidMat);
    flaskLiquid.renderOrder = 3;
    flaskGroup.add(flaskLiquid);

    tagPart(
      flaskGroup,
      isOxalic ? 'Oxalic Acid Flask' : 'Mohr’s Salt Flask',
      isOxalic ? 'Contains 20 mL M/20 oxalic acid + dil. H₂SO₄.' : 'Contains 20 mL M/20 Mohr’s salt + dil. H₂SO₄.',
      interactables
    );
    group.add(flaskGroup);

    // Side reagent bottle (KMnO4 stock)
    const stockGroup = new THREE.Group();
    stockGroup.position.set(1.45, 0, -0.55);
    const bottleBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.72, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x5c341a, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.92 })
    );
    bottleBody.position.y = 0.36;
    bottleBody.castShadow = true;
    const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 18), bottleBody.material);
    bottleNeck.position.y = 0.82;
    const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.11, 18), assets.rubberMat);
    bottleCap.position.y = 0.96;
    const lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.16),
      new THREE.MeshBasicMaterial({ map: createLabelTexture(assets.maxAniso, 'KMnO₄', 'STANDARD M/100', '#7e22ce') })
    );
    lbl.position.set(0, 0.38, 0.265);
    stockGroup.add(bottleBody, bottleNeck, bottleCap, lbl);
    addContactShadow(group, assets.contactShadowTex, 0.42, 0.42, 1.45, -0.55);
    tagPart(stockGroup, 'Amber Reagent Bottle', 'Stores light-sensitive potassium permanganate solution.', interactables);
    group.add(stockGroup);

    // Falling droplet indicator
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), kmno4Mat);
    drop.position.set(0.12, 1.0, 0);
    group.add(drop);

    let lastVol = -1;
    let dripPulse = 0;

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec, dt) {
        const vol = Number(state.volume ?? 0);
        const molarity = Number(state.molarity ?? 0.05);
        const temp = Number(state.temperature ?? (isOxalic ? 64 : 25));
        const res = computeTitration(vol, molarity, temp, isOxalic);

        if (lastVol >= 0 && vol > lastVol + 0.01) {
          dripPulse = 0.7;
        }
        lastVol = vol;
        dripPulse = Math.max(0, dripPulse - dt * 1.1);

        // Update burette column height (full at 0 mL -> low at 35 mL)
        const fillFrac = Math.max(0.08, 1 - vol / 38);
        bLiquid.scale.y = fillFrac * 1.98;

        // Update flask color & volume slightly
        flaskLiquidMat.color.setHex(res.flaskColorHex);
        const liquidScaleY = 1 + (vol / 35) * 0.42;
        flaskLiquid.scale.set(1, liquidScaleY, 1);

        // Gentle swirl on endpoint or while adding drops
        const swirl = dripPulse > 0.05 ? Math.sin(elapsedSec * 14) * 0.045 * dripPulse : 0;
        flaskGroup.rotation.z = swirl;
        stopcockHandle.rotation.x = dripPulse > 0.1 ? Math.PI / 2 : 0;

        // Falling drop animation
        const dropTop = 1.08;
        const dropBot = flaskY + 0.34 * liquidScaleY;
        const dropT = (elapsedSec * 1.7) % 1;
        drop.visible = dripPulse > 0.05 || vol > 0.1;
        const activeAlpha = dripPulse > 0.05 ? 1 : 0.65;
        drop.position.y = dropTop - dropT * (dropTop - dropBot);
        drop.scale.setScalar(activeAlpha * (dropT < 0.85 ? 1 : 0.5));

        if (flameOuter && flameInner) {
          const heatLevel = Math.max(0, (temp - 25) / 55);
          const flicker = 0.92 + Math.sin(elapsedSec * 19) * 0.08;
          flameOuter.visible = heatLevel > 0.05;
          flameInner.visible = heatLevel > 0.05;
          flameOuter.scale.set(0.8 + heatLevel * 0.3, (0.45 + heatLevel * 0.75) * flicker, 0.8 + heatLevel * 0.3);
          flameInner.scale.set(0.8 + heatLevel * 0.2, (0.4 + heatLevel * 0.65) * flicker, 0.8 + heatLevel * 0.2);

          steamParts.forEach((p, idx) => {
            p.visible = temp >= 55;
            if (p.visible) {
              const t = ((elapsedSec * 0.55) + idx * 0.21) % 1;
              p.position.set(0.12 + Math.sin(elapsedSec * 2 + idx) * 0.09, flaskY + 1.0 + t * 0.55, Math.cos(elapsedSec * 1.7 + idx) * 0.06);
              p.scale.setScalar(0.6 + t * 1.1);
            }
          });
        }
      },
    };
  }

  if (id === 'salt-flame') {
    const burner = buildBunsenBurner(assets);
    group.add(burner.group);
    addContactShadow(group, assets.contactShadowTex, 0.55, 0.55, 0, 0);
    tagPart(burner.group, 'Bunsen Burner', 'Produces non-luminous blue flame for atomic emission tests.', interactables);

    // Colored outer flame envelope
    const emitGeo = new THREE.ConeGeometry(0.16, 0.78, 22, 1, false);
    emitGeo.translate(0, 0.39, 0);
    const emitMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const emitFlame = new THREE.Mesh(emitGeo, emitMat);
    emitFlame.position.y = 0.74;
    emitFlame.renderOrder = 9;
    group.add(emitFlame);

    // Platinum wire loop holder
    const wireHolder = new THREE.Group();
    const glassRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.45, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.1, transparent: true, opacity: 0.7 })
    );
    glassRod.rotation.z = Math.PI / 2 - 0.18;
    glassRod.position.x = 0.95;
    const ptWire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), assets.chromeMat);
    ptWire.rotation.z = Math.PI / 2 - 0.18;
    ptWire.position.set(0.18, -0.14, 0);
    const ptLoop = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 8, 16), assets.chromeMat);
    ptLoop.position.set(-0.02, -0.175, 0);
    wireHolder.add(glassRod, ptWire, ptLoop);
    wireHolder.position.set(0.02, 1.25, 0);
    tagPart(wireHolder, 'Platinum Wire Loop', 'Introduces the salt paste cleanly into the flame edge.', interactables);
    group.add(wireHolder);

    // Watch glass with crystalline salt sample
    const watch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.24, 0.06, 24),
      assets.glassMat
    );
    watch.position.set(-0.95, 0.03, 0.35);
    const saltPile = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.11, 18),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.85 })
    );
    saltPile.position.set(-0.95, 0.1, 0.35);
    addContactShadow(group, assets.contactShadowTex, 0.45, 0.45, -0.95, 0.35);
    tagPart(watch, 'Watch Glass & Salt Sample', 'Holds the salt paste prepared with concentrated HCl.', interactables);
    group.add(watch, saltPile);

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec) {
        const ion = String(state.ion ?? 'cu');
        const info = FLAME_COLORS[ion] ?? FLAME_COLORS.cu;
        const inFlame = Boolean(state.wireInFlame);

        const flicker = 0.92 + Math.sin(elapsedSec * 22) * 0.08 + Math.cos(elapsedSec * 15) * 0.04;
        burner.outerFlame.scale.set(1, flicker, 1);
        burner.innerFlame.scale.set(1, 0.96 + Math.sin(elapsedSec * 18) * 0.06, 1);

        emitFlame.visible = inFlame;
        emitMat.color.setHex(info.colorHex);
        emitFlame.scale.set(0.95 + Math.sin(elapsedSec * 13) * 0.08, flicker * 1.12, 0.95);

        (saltPile.material as THREE.MeshStandardMaterial).color.setHex(info.colorHex);
        wireHolder.position.x = inFlame ? 0.02 : 0.72;
        wireHolder.position.y = inFlame ? 1.24 + Math.sin(elapsedSec * 3) * 0.015 : 1.02;
      },
    };
  }

  if (id === 'salt-cations' || id === 'salt-anions' || id === 'functional-groups') {
    // Wooden test-tube rack with 5 tubes
    const rack = new THREE.Group();
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.62), assets.woodMat);
    rackBase.position.y = 0.05;
    rackBase.receiveShadow = true;
    rackBase.castShadow = true;
    const rackMid = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.56), assets.woodMat);
    rackMid.position.y = 0.72;
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.5), assets.woodMat);
    leftPost.position.set(-1.22, 0.38, 0);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.5), assets.woodMat);
    rightPost.position.set(1.22, 0.38, 0);
    rack.add(rackBase, rackMid, leftPost, rightPost);
    addContactShadow(group, assets.contactShadowTex, 1.65, 0.65, 0, 0);
    tagPart(rack, 'Wooden Test-Tube Rack', 'Supports five borosilicate reaction tubes for parallel qualitative analysis.', interactables);
    group.add(rack);

    const palette =
      id === 'salt-cations'
        ? [
            { key: 'cu', label: 'Cu²⁺', base: 0xbae6fd, reacted: 0x1d4ed8, ppt: 0x0 },
            { key: 'pb', label: 'Pb²⁺', base: 0xf1f5f9, reacted: 0xfacc15, ppt: 0xeab308 },
            { key: 'fe', label: 'Fe³⁺', base: 0xfde68a, reacted: 0x1e3a8a, ppt: 0x172554 },
            { key: 'zn', label: 'Zn²⁺', base: 0xf8fafc, reacted: 0xe2e8f0, ppt: 0xffffff },
            { key: 'nh4', label: 'NH₄⁺', base: 0xf1f5f9, reacted: 0x92400e, ppt: 0x78350f },
          ]
        : id === 'salt-anions'
          ? [
              { key: 'no3', label: 'NO₃⁻', base: 0xdcfce7, reacted: 0xecfdf5, ppt: 0x713f12 },
              { key: 'co3', label: 'CO₃²⁻', base: 0xf1f5f9, reacted: 0xe2e8f0, ppt: 0x0 },
              { key: 'cl', label: 'Cl⁻', base: 0xf8fafc, reacted: 0xe2e8f0, ppt: 0xffffff },
              { key: 'so4', label: 'SO₄²⁻', base: 0xf8fafc, reacted: 0xe2e8f0, ppt: 0xffffff },
              { key: 'i', label: 'I⁻', base: 0xfef3c7, reacted: 0x7e22ce, ppt: 0x6b21a8 },
            ]
          : [
              { key: 'aldehyde', label: '-CHO', base: 0xf8fafc, reacted: 0xd4d4d8, ppt: 0x0 },
              { key: 'phenol', label: 'Ar-OH', base: 0xf8fafc, reacted: 0x6d28d9, ppt: 0x0 },
              { key: 'alcohol', label: '-OH', base: 0xfef08a, reacted: 0xbe123c, ppt: 0x0 },
              { key: 'ketone', label: '>C=O', base: 0xfef3c7, reacted: 0xea580c, ppt: 0xc2410c },
              { key: 'acid', label: '-COOH', base: 0xf8fafc, reacted: 0xe0f2fe, ppt: 0x0 },
            ];

    const tubes: { key: string; group: THREE.Group; liqMat: THREE.MeshPhysicalMaterial; pptMesh: THREE.Mesh; ringMesh: THREE.Mesh; mirrorMesh: THREE.Mesh }[] = [];
    const bubbles: THREE.Mesh[] = [];
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });

    palette.forEach((entry, idx) => {
      const x = -0.9 + idx * 0.45;
      const tGroup = new THREE.Group();
      tGroup.position.set(x, 0.12, 0);

      const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1.15, 22, 1, true), assets.glassMat);
      glassCyl.position.y = 0.69;
      glassCyl.renderOrder = 4;
      const glassBot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), assets.glassMat);
      glassBot.position.y = 0.115;
      glassBot.renderOrder = 4;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 22), assets.glassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.26;

      const liqMat = new THREE.MeshPhysicalMaterial({ color: entry.base, roughness: 0.15, transparent: true, opacity: 0.85 });
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.56, 20), liqMat);
      liq.position.y = 0.4;
      liq.renderOrder = 3;

      const pptMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.092, 0.16, 18),
        new THREE.MeshStandardMaterial({ color: entry.ppt || 0xffffff, roughness: 0.9 })
      );
      pptMesh.position.y = 0.18;
      pptMesh.visible = false;

      // Special brown ring band for NO3-
      const ringMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.102, 0.102, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: 0x5c2b10, roughness: 0.35 })
      );
      ringMesh.position.y = 0.42;
      ringMesh.visible = false;

      // Special silver mirror band for Tollens' test
      const mirrorMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.106, 0.106, 0.48, 20, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.98, roughness: 0.06, side: THREE.DoubleSide })
      );
      mirrorMesh.position.y = 0.4;
      mirrorMesh.visible = false;

      tGroup.add(glassCyl, glassBot, rim, liq, pptMesh, ringMesh, mirrorMesh);
      tagPart(tGroup, `Test Tube (${entry.label})`, 'Contains aqueous sample ready for confirmatory reagent addition.', interactables);
      group.add(tGroup);
      tubes.push({ key: entry.key, group: tGroup, liqMat, pptMesh, ringMesh, mirrorMesh });
    });

    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), bubbleMat);
      b.visible = false;
      group.add(b);
      bubbles.push(b);
    }

    // Hovering dropper above active test tube
    const dropper = new THREE.Group();
    const dGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.01, 0.38, 12), assets.glassMat);
    const dBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
    dBulb.position.y = 0.22;
    dropper.add(dGlass, dBulb);
    dropper.position.set(0, 1.85, 0);
    group.add(dropper);

    const activeKeyName = id === 'salt-cations' ? 'cation' : id === 'salt-anions' ? 'anion' : 'group';

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec) {
        const activeKey = String(state[activeKeyName] ?? palette[0].key);
        const added = Boolean(state.reagentAdded);
        let activeIdx = 0;

        tubes.forEach((t, idx) => {
          const entry = palette[idx];
          const isSel = t.key === activeKey;
          if (isSel) activeIdx = idx;
          t.group.position.y = isSel ? 0.34 : 0.12;
          const showRxn = isSel && added;
          t.liqMat.color.setHex(showRxn ? entry.reacted : entry.base);
          t.pptMesh.visible = showRxn && entry.ppt !== 0 && entry.key !== 'no3' && entry.key !== 'i';
          t.ringMesh.visible = showRxn && entry.key === 'no3';
          t.mirrorMesh.visible = showRxn && entry.key === 'aldehyde';
        });

        const ax = -0.9 + activeIdx * 0.45;
        dropper.position.x = ax;
        dropper.position.y = 1.82 + Math.sin(elapsedSec * 2.5) * 0.04;

        const fizzy = added && (activeKey === 'co3' || activeKey === 'acid' || activeKey === 'i');
        bubbles.forEach((b, i) => {
          b.visible = fizzy;
          if (fizzy) {
            const p = ((elapsedSec * 1.4) + i * 0.13) % 1;
            b.position.set(ax + Math.sin(i * 4 + elapsedSec * 5) * 0.05, 0.55 + p * 0.65, Math.cos(i * 3) * 0.04);
          }
        });
      },
    };
  }

  if (id === 'kinetics-thiosulfate') {
    // Crisp white paper with bold black X cross
    const paperTex = createCrossPaperTexture(assets.maxAniso);
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.02, 1.55),
      new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9 })
    );
    paper.position.y = 0.01;
    paper.receiveShadow = true;
    tagPart(paper, 'Cross-Mark Sheet', 'View vertically through the flask; stop timer when colloidal sulfur obscures the X.', interactables);
    group.add(paper);

    const flask = buildConicalFlask(assets, 1.15, 0.52);
    flask.position.y = 0.025;
    group.add(flask);

    const sulfurMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6efb8,
      roughness: 0.25,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const liqGeo = new THREE.CylinderGeometry(0.32, 0.47, 0.36, 32);
    liqGeo.translate(0, 0.18, 0);
    const liq = new THREE.Mesh(liqGeo, sulfurMat);
    liq.position.y = 0.04;
    liq.renderOrder = 3;
    tagPart(flask, 'Reaction Flask', 'Na₂S₂O₃ + 2HCl produces pale yellow colloidal sulfur precipitate.', interactables);
    group.add(liq);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const conc = Number(state.concentration ?? 0.05);
        const temp = Number(state.temperature ?? 30);
        const elapsed = Number(state.elapsed ?? 0);
        const res = computeKinetics(conc, temp, elapsed);
        sulfurMat.opacity = 0.08 + res.turbidity * 0.91;
        sulfurMat.color.setHex(res.turbidity > 0.5 ? 0xeae198 : 0xf2f4d8);
      },
    };
  }

  if (id === 'enthalpy-calorimeter') {
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 1.12, 32), assets.woodMat);
    jacket.position.y = 0.56;
    jacket.castShadow = true;
    jacket.receiveShadow = true;
    addContactShadow(group, assets.contactShadowTex, 0.9, 0.9, 0, 0);

    const copperRim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.16, 28), assets.copperMat);
    copperRim.position.y = 0.58;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.09, 32), assets.woodMat);
    lid.position.y = 1.17;
    tagPart(jacket, 'Insulated Calorimeter', 'Wooden jacket minimizes heat exchange; inner copper vessel conducts uniformly.', interactables);
    group.add(jacket, copperRim, lid);

    // Thermometer housing + live mercury column
    const thermTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.9, 16), assets.glassMat);
    thermTube.position.set(-0.18, 1.68, 0);
    const mercGeo = new THREE.CylinderGeometry(0.017, 0.017, 1.0, 12);
    mercGeo.translate(0, 0.5, 0);
    const mercMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2 });
    const merc = new THREE.Mesh(mercGeo, mercMat);
    merc.position.set(-0.18, 1.05, 0);
    tagPart(thermTube, 'Precision Thermometer', 'Displays live temperature rise (exothermic) or drop (endothermic).', interactables);
    group.add(thermTube, merc);

    // Glass stirrer rod
    const stirrer = new THREE.Group();
    const sRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 12), assets.glassMat);
    const sKnob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), assets.rubberMat);
    sKnob.position.y = 0.78;
    stirrer.add(sRod, sKnob);
    stirrer.position.set(0.22, 1.48, 0);
    tagPart(stirrer, 'Glass Stirrer', 'Homogenizes the mixture quickly for an accurate maximum ΔT reading.', interactables);
    group.add(stirrer);

    return {
      group,
      interactables,
      hasContinuousAnimation: true,
      update(state, elapsedSec) {
        const rxn = state.reaction === 'dissolution' ? 'dissolution' : 'neutralization';
        const vol = Number(state.volume ?? 50);
        const prog = Number(state.progress ?? 0.5);
        const res = computeCalorimetry(rxn, vol, prog);
        const normalized = Math.min(1, Math.max(0.12, (res.currentTemp - 18) / 18));
        merc.scale.y = normalized * 1.3;
        mercMat.color.setHex(res.isExothermic ? 0xdc2626 : 0x0284c7);
        stirrer.position.y = 1.46 + Math.sin(elapsedSec * 4.5) * 0.14;
      },
    };
  }

  if (id === 'colloid-sol') {
    const beaker = buildBeaker(assets, 0.52, 1.05);
    addContactShadow(group, assets.contactShadowTex, 0.72, 0.72, 0, 0);
    group.add(beaker);

    const solMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.12, transparent: true, opacity: 0.68 });
    const solLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.76, 28), solMat);
    solLiquid.position.y = 0.39;
    solLiquid.renderOrder = 3;
    tagPart(beaker, 'Colloidal Sol Beaker', 'Compare Tyndall light scattering across lyophobic, lyophilic, and true solutions.', interactables);
    group.add(solLiquid);

    // Laser pointer mounted on small stand
    const laserStand = new THREE.Group();
    const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.32), assets.ironMat);
    lBase.position.y = 0.04;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 12), assets.chromeMat);
    lPost.position.y = 0.27;
    const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 }));
    lBody.rotation.z = Math.PI / 2;
    lBody.position.y = 0.48;
    laserStand.add(lBase, lPost, lBody);
    laserStand.position.set(-1.75, 0, 0);
    tagPart(laserStand, 'Laser Light Source', 'Emits a narrow collimated red beam through the optical medium.', interactables);
    group.add(laserStand);

    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 2.8, 12),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85 })
    );
    outerBeam.rotation.z = Math.PI / 2;
    outerBeam.position.set(-0.2, 0.48, 0);
    group.add(outerBeam);

    // Scattering cone visible inside colloidal sols
    const tyndallCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.042, 0.96, 20),
      new THREE.MeshBasicMaterial({ color: 0xfca5a5, transparent: true, opacity: 0.72, depthWrite: false })
    );
    tyndallCone.rotation.z = Math.PI / 2;
    tyndallCone.position.set(0, 0.48, 0);
    tyndallCone.renderOrder = 5;
    group.add(tyndallCone);

    // Contrast dark screen behind beaker
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.4, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
    );
    screen.position.set(0, 0.7, -0.95);
    group.add(screen);

    return {
      group,
      interactables,
      hasContinuousAnimation: false,
      update(state) {
        const sample = String(state.sample ?? 'feoh3');
        const laser = Boolean(state.laserOn);
        outerBeam.visible = laser;
        if (sample === 'feoh3') {
          solMat.color.setHex(0x9a3412);
          solMat.opacity = 0.72;
          tyndallCone.visible = laser;
          (tyndallCone.material as THREE.MeshBasicMaterial).opacity = 0.82;
        } else if (sample === 'starch') {
          solMat.color.setHex(0xe2e8f0);
          solMat.opacity = 0.65;
          tyndallCone.visible = laser;
          (tyndallCone.material as THREE.MeshBasicMaterial).opacity = 0.62;
        } else {
          solMat.color.setHex(0xe0f2fe);
          solMat.opacity = 0.34;
          tyndallCone.visible = false;
        }
      },
    };
  }

  // daniell-cell
  const leftBeaker = buildBeaker(assets, 0.48, 0.96);
  leftBeaker.position.set(-0.92, 0, 0);
  const rightBeaker = buildBeaker(assets, 0.48, 0.96);
  rightBeaker.position.set(0.92, 0, 0);
  addContactShadow(group, assets.contactShadowTex, 0.65, 0.65, -0.92, 0);
  addContactShadow(group, assets.contactShadowTex, 0.65, 0.65, 0.92, 0);
  group.add(leftBeaker, rightBeaker);

  const znSolMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.1, transparent: true, opacity: 0.5 });
  const znSol = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.62, 26), znSolMat);
  znSol.position.set(-0.92, 0.32, 0);
  znSol.renderOrder = 3;

  const cuSolMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.1, transparent: true, opacity: 0.78 });
  const cuSol = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.62, 26), cuSolMat);
  cuSol.position.set(0.92, 0.32, 0);
  cuSol.renderOrder = 3;
  group.add(znSol, cuSol);

  // Electrodes
  const znRod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.045), assets.chromeMat);
  znRod.position.set(-1.12, 0.72, 0);
  const cuRod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.045), assets.copperMat);
  cuRod.position.set(1.12, 0.72, 0);
  tagPart(znRod, 'Zinc Anode (−)', 'Oxidation occurs: Zn → Zn²⁺ + 2e⁻.', interactables);
  tagPart(cuRod, 'Copper Cathode (+)', 'Reduction occurs: Cu²⁺ + 2e⁻ → Cu.', interactables);
  group.add(znRod, cuRod);

  // U-tube Salt Bridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.32, 0),
    new THREE.Vector3(-0.68, 1.24, 0),
    new THREE.Vector3(0, 1.38, 0),
    new THREE.Vector3(0.68, 1.24, 0),
    new THREE.Vector3(0.68, 0.32, 0),
  ]);
  const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 32, 0.072, 14, false), assets.glassMat);
  bridge.renderOrder = 4;
  tagPart(bridge, 'KCl Agar Salt Bridge', 'Maintains electrical neutrality and completes the internal ionic circuit.', interactables);
  group.add(bridge);

  // Voltmeter behind cell
  const meter = buildAnalogMeter(assets, 'V', 0, 1.5, '#1d4ed8');
  meter.group.position.set(0, 0, -1.05);
  tagPart(meter.group, 'Voltmeter', 'Measures open-circuit EMF according to the Nernst equation.', interactables);
  group.add(meter.group);

  // Leads
  const w1 = buildWire(new THREE.Vector3(-1.12, 1.28, 0), new THREE.Vector3(-0.26, 0.25, -0.82), 0.12, 0x0f172a);
  const w2 = buildWire(new THREE.Vector3(1.12, 1.28, 0), new THREE.Vector3(0.26, 0.25, -0.82), 0.12, 0xdc2626);
  group.add(w1, w2);

  // Animated electron pulses moving anode -> cathode
  const eBeads: THREE.Mesh[] = [];
  const eMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const eCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 1.28, 0),
    new THREE.Vector3(-0.26, 0.25, -0.82),
    new THREE.Vector3(0.26, 0.25, -0.82),
    new THREE.Vector3(1.12, 1.28, 0),
  ]);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eMat);
    group.add(b);
    eBeads.push(b);
  }

  return {
    group,
    interactables,
    hasContinuousAnimation: true,
    update(state, elapsedSec) {
      const zn = Number(state.znConc ?? 1.0);
      const cu = Number(state.cuConc ?? 1.0);
      const res = computeDaniellCell(zn, cu);
      meter.setValue(res.emf);
      cuSolMat.opacity = 0.25 + Math.min(1, cu / 1.5) * 0.65;
      eBeads.forEach((b, i) => {
        const t = ((elapsedSec * 0.28) + i / eBeads.length) % 1;
        eCurve.getPoint(t, b.position);
      });
    },
  };
}

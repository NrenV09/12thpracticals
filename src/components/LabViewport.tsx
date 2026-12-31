import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CameraPreset, PartInfo, PracticalDefinition } from '../types/lab';
import {
  createContactShadowTexture,
  createGraniteTextures,
  createLabTileTexture,
  createWoodTexture,
} from '../scene/textures';
import { type SceneSharedAssets, buildLabEnvironment } from '../scene/helpers';
import { type ActiveSceneHandle, buildChemistryScene } from '../scene/chemistryScenes';
import { buildPhysicsScene } from '../scene/physicsScenes';

interface LabViewportProps {
  practical: PracticalDefinition;
  simState: Record<string, number | string | boolean>;
  cameraPreset: CameraPreset;
  cameraPresetTick: number;
  onSelectPart: (info: PartInfo | null) => void;
}

const _camPosTarget = new THREE.Vector3();
const _orbitTarget = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function LabViewport({
  practical,
  simState,
  cameraPreset,
  cameraPresetTick,
  onSelectPart,
}: LabViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const practicalRef = useRef(practical);
  const simStateRef = useRef(simState);
  const onSelectPartRef = useRef(onSelectPart);
  const cameraGoalRef = useRef<{ pos: [number, number, number]; target: [number, number, number]; active: boolean }>({
    pos: cameraPreset.position,
    target: cameraPreset.target,
    active: false,
  });

  const sceneSwapRef = useRef<((p: PracticalDefinition) => void) | null>(null);
  const wakeRenderRef = useRef<(() => void) | null>(null);

  practicalRef.current = practical;
  simStateRef.current = simState;
  onSelectPartRef.current = onSelectPart;

  // Mount Three.js renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbe3ec);
    scene.fog = new THREE.Fog(0xdbe3ec, 11, 26);

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720),
      0.1,
      50
    );
    const initialPreset = practicalRef.current.cameraPresets.default;
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.8;
    controls.maxDistance = 11.5;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.1;
    controls.update();

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool daylight studio 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xeef4fb, 0x475569, 0.8);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
    keyLight.position.set(5.5, 8.5, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7dcff, 0.72);
    rimLight.position.set(-5.0, 4.5, -4.5);
    scene.add(rimLight);

    // Procedural shared textures & PBR materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const graniteMaps = createGraniteTextures(maxAniso);
    const tileTex = createLabTileTexture(maxAniso);
    const woodTex = createWoodTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();

    buildLabEnvironment(scene, maxAniso, graniteMaps, tileTex);

    const assets: SceneSharedAssets = {
      isSoftwareGl,
      maxAniso,
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.06,
        transparent: true,
        opacity: isSoftwareGl ? 0.34 : 0.36,
        ior: 1.5,
        clearcoat: 1.0,
        depthWrite: false,
      }),
      liquidBaseMat: new THREE.MeshPhysicalMaterial({
        color: 0xd0ead4,
        roughness: 0.1,
        metalness: 0,
        transparent: true,
        opacity: 0.8,
      }),
      brassMat: new THREE.MeshStandardMaterial({
        color: 0xd4a84f,
        metalness: 0.88,
        roughness: 0.24,
      }),
      chromeMat: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.18,
      }),
      copperMat: new THREE.MeshStandardMaterial({
        color: 0xc87544,
        metalness: 0.86,
        roughness: 0.28,
      }),
      ironMat: new THREE.MeshStandardMaterial({
        color: 0x333c48,
        metalness: 0.6,
        roughness: 0.62,
      }),
      rubberMat: new THREE.MeshStandardMaterial({
        color: 0x1e242c,
        metalness: 0.05,
        roughness: 0.85,
      }),
      porcelainMat: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.0,
        roughness: 0.22,
      }),
      woodMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: woodTex,
        roughness: 0.68,
        metalness: 0.04,
      }),
      contactShadowTex,
    };

    let activeHandle: ActiveSceneHandle | null = null;
    let activeId = '';

    const loadPracticalScene = (p: PracticalDefinition) => {
      if (activeHandle) {
        scene.remove(activeHandle.group);
        activeHandle.group.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        });
      }
      activeId = p.id;
      activeHandle =
        p.subject === 'chemistry'
          ? buildChemistryScene(p.id, assets)
          : buildPhysicsScene(p.id, assets);
      scene.add(activeHandle.group);
      activeHandle.update(simStateRef.current, 0, 0.016);
      wakeRender();
    };

    // Frame scheduling (on-demand + paced software-WebGL loop for animated scenes)
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const startTime = performance.now();
    let lastTime = startTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndRender() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = (now - startTime) / 1000;

      // Smooth damped camera preset transitions
      let camMoving = false;
      if (cameraGoalRef.current.active) {
        _camPosTarget.set(...cameraGoalRef.current.pos);
        _orbitTarget.set(...cameraGoalRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 7.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _orbitTarget.x, 7.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _orbitTarget.y, 7.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _orbitTarget.z, 7.5, dt);
        if (camera.position.distanceTo(_camPosTarget) < 0.025 && controls.target.distanceTo(_orbitTarget) < 0.02) {
          camera.position.copy(_camPosTarget);
          controls.target.copy(_orbitTarget);
          cameraGoalRef.current.active = false;
        } else {
          camMoving = true;
        }
      }

      controls.update();
      if (activeHandle) {
        activeHandle.update(simStateRef.current, elapsedSec, dt);
      }
      renderer.render(scene, camera);
      return camMoving;
    }

    function wakeRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const camMoving = stepAndRender();
        const needsLoop = camMoving || Boolean(activeHandle?.hasContinuousAnimation);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsLoop)) {
            wakeRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    sceneSwapRef.current = (p: PracticalDefinition) => {
      if (p.id !== activeId) loadPracticalScene(p);
    };
    wakeRenderRef.current = wakeRender;

    // Initial load
    loadPracticalScene(practicalRef.current);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Cancel camera preset damping when user takes control
    const handleControlStart = () => {
      cameraGoalRef.current.active = false;
    };
    const handleControlChange = () => {
      wakeRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Click raycasting for inspecting 3D apparatus parts
    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      if (!activeHandle) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(activeHandle.interactables, true);
      if (hits.length > 0 && hits[0].object.userData.partInfo) {
        onSelectPartRef.current(hits[0].object.userData.partInfo as PartInfo);
      } else {
        onSelectPartRef.current(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Context loss safety
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      wakeRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    // Resize observer
    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      wakeRender();
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      envTarget.dispose();
      graniteMaps.map.dispose();
      graniteMaps.bumpMap.dispose();
      tileTex.dispose();
      woodTex.dispose();
      contactShadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap 3D apparatus when practical changes
  useEffect(() => {
    sceneSwapRef.current?.(practical);
  }, [practical]);

  // Trigger camera transition on preset selection
  useEffect(() => {
    if (cameraPresetTick === 0) return;
    cameraGoalRef.current = {
      pos: cameraPreset.position,
      target: cameraPreset.target,
      active: true,
    };
    wakeRenderRef.current?.();
  }, [cameraPreset, cameraPresetTick]);

  // Wake render when state sliders change on static scenes
  useEffect(() => {
    wakeRenderRef.current?.();
  }, [simState]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#e6ecf2]">
      <div
        ref={mountRef}
        data-testid="lab-canvas-mount"
        className="h-full w-full"
        aria-label={`Interactive 3D apparatus for ${practical.title}`}
      />
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#e6ecf2]/95 text-center">
          <div className="max-w-sm rounded-xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Graphics context paused</p>
            <p className="mt-1 text-xs text-slate-600">Reload or wait a moment for the 3D bench to restore automatically.</p>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  CheckCircle2,
  Download,
  Eye,
  FlipVertical2,
  Grid3X3,
  Layers,
  Lock,
  Scissors,
  Unlock,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from 'lucide-react';
import type {
  BrickMeshData,
  FitSettings,
  FitZone,
  PackedPlate,
  PrinterPreset,
} from '../types/brick';
import { FIT_ZONE_META } from '../types/brick';
import { generateBrickMesh } from '../engine/brickGenerator';

export type ColorViewMode = 'fitZones' | 'partColor';

interface SingleMeshViewportProps {
  mode: 'part';
  mesh: BrickMeshData;
  partTitle: string;
  partColorHex: string;
  colorMode: ColorViewMode;
  onColorModeChange: (m: ColorViewMode) => void;
  fit: FitSettings;
  onDownloadSTL?: () => void;
  compact?: boolean;
}

interface PlateViewportProps {
  mode: 'plate';
  plate: PackedPlate | null;
  printer: PrinterPreset;
  fit: FitSettings;
  scalePercent: number;
}

export type Viewport3DProps = SingleMeshViewportProps | PlateViewportProps;

/**
 * Convert indexed Z-up BrickMeshData into a crisp Three.js BufferGeometry (Y-up)
 * with flat-faceted per-triangle vertex colors so every face is 100% solid and sharp.
 */
function buildThreeGeometry(
  mesh: BrickMeshData,
  colorMode: ColorViewMode,
  partColorHex: string
): THREE.BufferGeometry {
  const triCount = mesh.indices.length / 3;
  const posArr = new Float32Array(triCount * 9);
  const colArr = new Float32Array(triCount * 9);

  const solidColor = new THREE.Color(partColorHex);
  const zoneColorCache = new Map<FitZone, THREE.Color>();
  for (const [k, v] of Object.entries(FIT_ZONE_META)) {
    zoneColorCache.set(k as FitZone, new THREE.Color(v.color));
  }

  const pos = mesh.positions;
  const idx = mesh.indices;

  for (let t = 0; t < triCount; t++) {
    const ia = idx[t * 3] * 3;
    const ib = idx[t * 3 + 1] * 3;
    const ic = idx[t * 3 + 2] * 3;

    // Z-up CAD -> Three.js Y-up: (x, y, z) -> (x, z, -y) preserves CCW outward winding
    const base = t * 9;
    posArr[base] = pos[ia];
    posArr[base + 1] = pos[ia + 2];
    posArr[base + 2] = -pos[ia + 1];

    posArr[base + 3] = pos[ib];
    posArr[base + 4] = pos[ib + 2];
    posArr[base + 5] = -pos[ib + 1];

    posArr[base + 6] = pos[ic];
    posArr[base + 7] = pos[ic + 2];
    posArr[base + 8] = -pos[ic + 1];

    const c =
      colorMode === 'fitZones'
        ? zoneColorCache.get(mesh.triangleZones[t]) ?? solidColor
        : solidColor;

    colArr[base] = c.r;
    colArr[base + 1] = c.g;
    colArr[base + 2] = c.b;
    colArr[base + 3] = c.r;
    colArr[base + 4] = c.g;
    colArr[base + 5] = c.b;
    colArr[base + 6] = c.r;
    colArr[base + 7] = c.g;
    colArr[base + 8] = c.b;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geom.computeVertexNormals();
  return geom;
}

export const Viewport3D: React.FC<Viewport3DProps> = (props) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const clipPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(-1, 0, 0), 9999));

  const [wireframe, setWireframe] = useState(false);
  const [cutawayEnabled, setCutawayEnabled] = useState(false);
  const [cutawayRatio, setCutawayRatio] = useState(0.5);
  const [viewFlipped, setViewFlipped] = useState(false);
  // Prevent touch scroll-trapping on mobile: orbit is enabled on desktop by default,
  // and on coarse touch devices users can toggle 3D orbit cleanly so vertical page scrolling never gets stuck!
  const [orbitActive, setOrbitActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(pointer: coarse)').matches;
  });

  // Initialize Three.js WebGL scene once with solid studio background & calibrated lighting
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd2dbe3);
    sceneRef.current = scene;

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(180, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.5, 4000);
    camera.position.set(34, 28, 36);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    // Never hijack page wheel scrolling — use the dedicated +/- zoom controls!
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minDistance = 8;
    controls.maxDistance = 1200;
    controlsRef.current = controls;

    // Balanced physical studio lighting (no whiteout / no ghosted faces!)
    const ambient = new THREE.AmbientLight(0xffffff, 0.36);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x738494, 0.45);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.05);
    keyLight.position.set(55, 95, 65);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.42);
    rimLight.position.set(-60, 40, -55);
    scene.add(rimLight);

    const underLight = new THREE.DirectionalLight(0xf1f5f9, 0.32);
    underLight.position.set(15, -75, 20);
    scene.add(underLight);

    const group = new THREE.Group();
    scene.add(group);
    contentGroupRef.current = group;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(120, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Sync OrbitControls interaction lock so touch users can scroll past the canvas effortlessly
  useEffect(() => {
    const controls = controlsRef.current;
    const renderer = rendererRef.current;
    if (!controls || !renderer) return;
    controls.enabled = orbitActive;
    renderer.domElement.style.touchAction = orbitActive ? 'none' : 'pan-y';
    renderer.domElement.style.pointerEvents = orbitActive ? 'auto' : 'none';
  }, [orbitActive]);

  // Update scene content whenever mesh / plate / visual toggles change
  useEffect(() => {
    const group = contentGroupRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const scene = sceneRef.current;
    if (!group || !camera || !controls || !scene) return;

    scene.background = new THREE.Color(props.mode === 'plate' ? 0xc7d2dc : 0xd2dbe3);

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }

    if (props.mode === 'part') {
      const { mesh, colorMode, partColorHex } = props;
      const geom = buildThreeGeometry(mesh, colorMode, partColorHex);

      const maxExtent = Math.max(mesh.stats.sizeX, 8);
      const cutX = (cutawayRatio - 0.5) * maxExtent;
      clipPlaneRef.current.constant = cutawayEnabled ? cutX : 9999;

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: colorMode === 'partColor' ? 0.3 : 0.44,
        metalness: 0.04,
        transparent: false,
        opacity: 1,
        wireframe,
        side: cutawayEnabled ? THREE.DoubleSide : THREE.FrontSide,
        clippingPlanes: cutawayEnabled ? [clipPlaneRef.current] : [],
      });

      const threeMesh = new THREE.Mesh(geom, mat);
      threeMesh.castShadow = true;
      threeMesh.receiveShadow = true;
      group.add(threeMesh);

      // Subtle dark crease lines for sharp brick facet readability
      if (!wireframe) {
        const edges = new THREE.EdgesGeometry(geom, 28);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: colorMode === 'fitZones' ? 0.34 : 0.22,
          clippingPlanes: cutawayEnabled ? [clipPlaneRef.current] : [],
        });
        group.add(new THREE.LineSegments(edges, lineMat));
      }

      // Solid studio drafting surface + subtle 8mm stud-pitch grid
      const span = Math.max(64, Math.max(mesh.stats.sizeX, mesh.stats.sizeY) * 2.5);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xc8d2dc,
        roughness: 0.92,
        metalness: 0,
      });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(span, span), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.06;
      floor.receiveShadow = true;
      group.add(floor);

      const grid = new THREE.GridHelper(span, Math.round(span / 8), 0x9aa8b6, 0xb5c1cd);
      grid.position.y = -0.02;
      group.add(grid);

      controls.target.set(0, mesh.stats.sizeZ * 0.48, 0);
    } else {
      const { plate, printer, fit, scalePercent } = props;
      const bedW = printer.bedX;
      const bedD = printer.bedY;

      // Solid textured dark PEI printer sheet
      const bedGeom = new THREE.BoxGeometry(bedW, 2.4, bedD);
      const bedMat = new THREE.MeshStandardMaterial({
        color: 0x1b232b,
        roughness: 0.72,
        metalness: 0.16,
      });
      const bedMesh = new THREE.Mesh(bedGeom, bedMat);
      bedMesh.position.set(0, -1.25, 0);
      bedMesh.receiveShadow = true;
      group.add(bedMesh);

      const borderGeom = new THREE.EdgesGeometry(new THREE.BoxGeometry(bedW, 2.4, bedD));
      const borderMat = new THREE.LineBasicMaterial({ color: 0xf2cd37 });
      const borderLines = new THREE.LineSegments(borderGeom, borderMat);
      borderLines.position.set(0, -1.25, 0);
      group.add(borderLines);

      const gridDivs = Math.round(Math.max(bedW, bedD) / 10);
      const grid = new THREE.GridHelper(Math.max(bedW, bedD), gridDivs, 0x3b4854, 0x2a343d);
      grid.scale.set(bedW / Math.max(bedW, bedD), 1, bedD / Math.max(bedW, bedD));
      grid.position.set(0, 0.02, 0);
      group.add(grid);

      if (plate) {
        const geomCache = new Map<string, THREE.BufferGeometry>();
        const matCache = new Map<string, THREE.MeshStandardMaterial>();
        const previewFit: FitSettings = { ...fit, segments: 16 };

        for (const placed of plate.parts) {
          const gKey = JSON.stringify([
            placed.spec.family,
            placed.spec.width,
            placed.spec.length,
            placed.spec.heightPlates,
            placed.spec.hollowStuds,
            placed.spec.slopeStudRow,
            placed.spec.beamThick,
            placed.spec.pinLength,
            placed.spec.snotSides,
            placed.colorHex,
          ]);
          let geom = geomCache.get(gKey);
          if (!geom) {
            const brickMesh = generateBrickMesh(placed.spec, previewFit, scalePercent);
            geom = buildThreeGeometry(brickMesh, 'partColor', placed.colorHex);
            geomCache.set(gKey, geom);
          }

          let mat = matCache.get(placed.colorHex);
          if (!mat) {
            mat = new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.3,
              metalness: 0.04,
            });
            matCache.set(placed.colorHex, mat);
          }

          const m = new THREE.Mesh(geom, mat);
          m.position.set(placed.x - bedW / 2, 0.06, -(placed.y - bedD / 2));
          if (placed.rotated) {
            m.rotation.y = Math.PI / 2;
          }
          m.castShadow = true;
          m.receiveShadow = true;
          group.add(m);
        }
      }

      controls.target.set(0, 4, 0);
      const dist = Math.max(bedW, bedD) * 1.15;
      camera.position.set(dist * 0.64, dist * 0.72, dist * 0.72);
    }
  }, [props, wireframe, cutawayEnabled, cutawayRatio]);

  // Reframe camera cleanly when switching part sizes
  const lastSizeKeyRef = useRef('');
  useEffect(() => {
    if (props.mode !== 'part') return;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const { sizeX, sizeY, sizeZ } = props.mesh.stats;
    const key = `${Math.round(sizeX / 4)}_${Math.round(sizeY / 4)}_${Math.round(sizeZ / 4)}`;
    if (key === lastSizeKeyRef.current) return;
    lastSizeKeyRef.current = key;
    const diag = Math.max(22, Math.hypot(sizeX, sizeY, sizeZ));
    camera.position.set(diag * 1.05, diag * 0.85, diag * 1.12);
    controls.target.set(0, sizeZ * 0.45, 0);
    setViewFlipped(false);
  }, [
    props.mode === 'part' ? props.mesh.stats.sizeX : 0,
    props.mode === 'part' ? props.mesh.stats.sizeY : 0,
    props.mode === 'part' ? props.mesh.stats.sizeZ : 0,
  ]);

  const zoomCamera = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = Math.max(10, Math.min(900, offset.length() * factor));
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  };

  const setCameraPreset = (preset: 'iso' | 'under' | 'top' | 'front') => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    if (props.mode === 'part') {
      const { sizeX, sizeY, sizeZ } = props.mesh.stats;
      const diag = Math.max(22, Math.hypot(sizeX, sizeY, sizeZ));
      const cy = sizeZ * 0.45;
      controls.target.set(0, cy, 0);
      if (preset === 'iso') {
        camera.position.set(diag * 1.05, diag * 0.85, diag * 1.12);
        setViewFlipped(false);
      } else if (preset === 'under') {
        camera.position.set(diag * 0.9, -diag * 0.92, diag * 0.95);
        setViewFlipped(true);
      } else if (preset === 'top') {
        camera.position.set(0, diag * 1.45, 0.01);
        setViewFlipped(false);
      } else if (preset === 'front') {
        camera.position.set(0, cy, diag * 1.38);
        setViewFlipped(false);
      }
    } else {
      const dist = Math.max(props.printer.bedX, props.printer.bedY) * 1.15;
      controls.target.set(0, 4, 0);
      if (preset === 'top') {
        camera.position.set(0, dist * 1.25, 0.01);
      } else {
        camera.position.set(dist * 0.64, dist * 0.72, dist * 0.72);
      }
    }
    controls.update();
  };

  if (props.mode === 'plate') {
    const { plate, printer } = props;
    return (
      <div className="vp-block">
        {/* Solid docked top toolbar — zero floating transparent overlays over the 3D bed! */}
        <div className="vp-toolbar">
          <div className="vp-toolbar-group">
            <span className="solid-tag">
              <Grid3X3 size={13} />
              {printer.brand} {printer.model} ({printer.bedX}×{printer.bedY} mm)
            </span>
            {plate && (
              <span className="solid-tag">
                <span className="zone-dot" style={{ background: plate.colorHex, marginRight: 2 }} />
                {plate.label} · {plate.parts.length} pcs · {plate.bedUsagePercent}% bed
              </span>
            )}
          </div>
          <div className="vp-toolbar-group">
            <button className="brick-btn sm" onClick={() => setCameraPreset('iso')}>
              <Box size={13} /> Iso
            </button>
            <button className="brick-btn sm" onClick={() => setCameraPreset('top')}>
              <Eye size={13} /> Top
            </button>
            <button className="brick-btn sm" onClick={() => zoomCamera(0.8)} aria-label="Zoom in">
              <ZoomIn size={13} />
            </button>
            <button className="brick-btn sm" onClick={() => zoomCamera(1.25)} aria-label="Zoom out">
              <ZoomOut size={13} />
            </button>
            <button
              className={`brick-btn sm ${orbitActive ? 'blue' : ''}`}
              onClick={() => setOrbitActive((v) => !v)}
              title={orbitActive ? 'Lock 3D so page scrolls freely' : 'Unlock 3D to drag & orbit'}
            >
              {orbitActive ? <Unlock size={13} /> : <Lock size={13} />}
              {orbitActive ? 'Orbit On' : 'Scroll Safe'}
            </button>
          </div>
        </div>

        <div className="viewport-canvas-wrap plate-mode">
          <div ref={mountRef} className="viewport-canvas-mount" />
        </div>
      </div>
    );
  }

  const { mesh, partTitle, colorMode, onColorModeChange, onDownloadSTL, compact } = props;
  const { stats } = mesh;

  return (
    <div className="vp-block">
      {/* Row 1: Part Title, Manifold Status, Coloring Toggle */}
      <div className="card-header">
        <div className="vp-title-wrap">
          <h3 className="vp-title">{partTitle}</h3>
          <span className={`solid-tag ${stats.isManifold ? 'ok' : 'warn'}`}>
            {stats.isManifold ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {stats.isManifold ? 'Manifold OK' : `${stats.boundaryEdges} open`}
          </span>
        </div>
        <div className="segmented" role="group" aria-label="3D Coloring mode">
          <button
            className={colorMode === 'fitZones' ? 'active' : ''}
            onClick={() => onColorModeChange('fitZones')}
          >
            <Layers size={13} /> Fit zones
          </button>
          <button
            className={colorMode === 'partColor' ? 'active' : ''}
            onClick={() => onColorModeChange('partColor')}
          >
            <Box size={13} /> Part color
          </button>
        </div>
      </div>

      {/* Row 2: Solid docked camera & inspection toolbar (no overlays covering the brick!) */}
      <div className="vp-toolbar">
        <div className="vp-toolbar-group">
          <button
            className={`brick-btn sm ${viewFlipped ? 'blue' : ''}`}
            onClick={() => setCameraPreset(viewFlipped ? 'iso' : 'under')}
            title="Inspect underside anti-stud tubes & inner clutch walls"
          >
            <FlipVertical2 size={13} /> {viewFlipped ? 'Top' : 'Underside'}
          </button>
          <button className="brick-btn sm" onClick={() => setCameraPreset('iso')}>
            Iso
          </button>
          <button className="brick-btn sm" onClick={() => setCameraPreset('top')}>
            Top
          </button>
          <button className="brick-btn sm" onClick={() => setCameraPreset('front')}>
            Side
          </button>
          <button
            className={`brick-btn sm ${cutawayEnabled ? 'blue' : ''}`}
            onClick={() => setCutawayEnabled((v) => !v)}
            title="Slice cross-section through studs and underside tubes"
          >
            <Scissors size={13} /> Cutaway
          </button>
          <button
            className={`brick-btn sm ${wireframe ? 'dark' : ''}`}
            onClick={() => setWireframe((v) => !v)}
          >
            Mesh
          </button>
        </div>

        <div className="vp-toolbar-group">
          <button className="brick-btn sm" onClick={() => zoomCamera(0.8)} aria-label="Zoom in">
            <ZoomIn size={13} />
          </button>
          <button className="brick-btn sm" onClick={() => zoomCamera(1.25)} aria-label="Zoom out">
            <ZoomOut size={13} />
          </button>
          <button
            className={`brick-btn sm ${orbitActive ? 'blue' : ''}`}
            onClick={() => setOrbitActive((v) => !v)}
            title={orbitActive ? 'Pause 3D drag so mobile scrolling never catches' : 'Enable 3D drag rotation'}
          >
            {orbitActive ? <Unlock size={13} /> : <Lock size={13} />}
            {orbitActive ? 'Orbit' : 'Scroll'}
          </button>
          {onDownloadSTL && (
            <button className="brick-btn sm dark" onClick={onDownloadSTL}>
              <Download size={13} /> .STL
            </button>
          )}
        </div>
      </div>

      {/* Optional inline cutaway slider bar (docked cleanly, never floating over geometry) */}
      {cutawayEnabled && (
        <div className="vp-cutaway-bar">
          <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
            Section cut: {Math.round(cutawayRatio * 100)}%
          </span>
          <input
            type="range"
            className="brick-range"
            style={{ maxWidth: 240 }}
            min={0.05}
            max={0.95}
            step={0.02}
            value={cutawayRatio}
            onChange={(e) => setCutawayRatio(parseFloat(e.target.value))}
          />
        </div>
      )}

      {/* 100% Unobstructed 3D Canvas */}
      <div className={`viewport-canvas-wrap ${compact ? 'compact' : ''}`}>
        <div ref={mountRef} className="viewport-canvas-mount" />
      </div>

      {/* Solid docked footer metrics & Fit-Zone Legend */}
      <div className="vp-footer-bar">
        <div className="vp-metrics-row">
          <span className="solid-tag mono">
            {stats.sizeX.toFixed(1)} × {stats.sizeY.toFixed(1)} × {stats.sizeZ.toFixed(1)} mm
          </span>
          <span className="solid-tag">
            ~{stats.filamentGrams.toFixed(1)} g PLA · ~{stats.printMinutes} min
          </span>
          <span className="solid-tag mono" style={{ color: 'var(--muted)' }}>
            {stats.triangles.toLocaleString()} tris
          </span>
        </div>

        {colorMode === 'fitZones' && (
          <div className="zone-legend-inline">
            {stats.zonesPresent
              .filter((z) => z !== 'body')
              .map((zone) => {
                const meta = FIT_ZONE_META[zone];
                return (
                  <span key={zone} className="zone-legend-item" title={meta.description}>
                    <span className="zone-dot" style={{ background: meta.color, marginRight: 0 }} />
                    {meta.label}
                  </span>
                );
              })}
            <span className="zone-legend-item" style={{ color: 'var(--muted)' }}>
              <span className="zone-dot" style={{ background: FIT_ZONE_META.body.color, marginRight: 0 }} />
              Body
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

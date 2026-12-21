import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  CheckCircle2,
  Eye,
  FlipVertical2,
  Grid3X3,
  Layers,
  Scissors,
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
  compact?: boolean;
}

interface PlateViewportProps {
  mode: 'plate';
  plate: PackedPlate | null;
  printer: PrinterPreset;
  fit: FitSettings;
  scalePercent: number;
  onSelectPartSpec?: (partId: string, colorId: number) => void;
}

export type Viewport3DProps = SingleMeshViewportProps | PlateViewportProps;

/**
 * Convert indexed Z-up BrickMeshData into a crisp Three.js BufferGeometry (Y-up in Three.js)
 * with flat-faceted per-triangle vertex colors for razor-sharp Fit Zone visualization!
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

    // Z-up CAD -> Three.js Y-up: (x, y, z) -> (x, z, -y) preserves right-handed CCW winding!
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

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 4000);
    camera.position.set(34, 28, 36);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 8;
    controls.maxDistance = 1200;
    controlsRef.current = controls;

    // Studio three-point lighting for crisp brick bevel readability
    const hemi = new THREE.HemisphereLight(0xffffff, 0xc7d2dc, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(55, 95, 65);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef5ff, 0.45);
    fillLight.position.set(-60, 40, -50);
    scene.add(fillLight);

    const underLight = new THREE.DirectionalLight(0xffffff, 0.42);
    underLight.position.set(10, -70, 20);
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

  // Update scene content whenever mesh / plate / visual toggles change
  useEffect(() => {
    const group = contentGroupRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!group || !camera || !controls) return;

    // Dispose old meshes cleanly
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

      // Update cutaway clipping plane
      const maxExtent = Math.max(mesh.stats.sizeX, 8);
      const cutX = (cutawayRatio - 0.5) * maxExtent;
      clipPlaneRef.current.constant = cutawayEnabled ? cutX : 9999;

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: colorMode === 'partColor' ? 0.28 : 0.42,
        metalness: 0.04,
        wireframe,
        side: cutawayEnabled ? THREE.DoubleSide : THREE.FrontSide,
        clippingPlanes: cutawayEnabled ? [clipPlaneRef.current] : [],
      });

      const threeMesh = new THREE.Mesh(geom, mat);
      threeMesh.castShadow = true;
      threeMesh.receiveShadow = true;
      group.add(threeMesh);

      // Crisp silhouette crease lines for technical CAD clarity
      if (!wireframe) {
        const edges = new THREE.EdgesGeometry(geom, 26);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x05131d,
          transparent: true,
          opacity: colorMode === 'fitZones' ? 0.28 : 0.16,
          clippingPlanes: cutawayEnabled ? [clipPlaneRef.current] : [],
        });
        const segs = new THREE.LineSegments(edges, lineMat);
        group.add(segs);
      }

      // Soft studio ground plane + subtle grid
      const span = Math.max(48, Math.max(mesh.stats.sizeX, mesh.stats.sizeY) * 2.2);
      const grid = new THREE.GridHelper(span, Math.round(span / 8), 0xb8c2ca, 0xd4dce2);
      grid.position.y = -0.04;
      group.add(grid);

      const shadowMat = new THREE.ShadowMaterial({ opacity: 0.13 });
      const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(span, span), shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.02;
      shadowPlane.receiveShadow = true;
      group.add(shadowPlane);

      // Adjust target smoothly to brick center
      const cy = mesh.stats.sizeZ * 0.48;
      controls.target.set(0, cy, 0);
    } else {
      // PLATE MODE: Render realistic PEI printer build plate + all packed 3D parts!
      const { plate, printer, fit, scalePercent } = props;
      const bedW = printer.bedX;
      const bedD = printer.bedY;

      // Textured dark PEI plate slab
      const bedGeom = new THREE.BoxGeometry(bedW, 2.2, bedD);
      const bedMat = new THREE.MeshStandardMaterial({
        color: 0x1d252c,
        roughness: 0.72,
        metalness: 0.18,
      });
      const bedMesh = new THREE.Mesh(bedGeom, bedMat);
      bedMesh.position.set(0, -1.15, 0);
      bedMesh.receiveShadow = true;
      group.add(bedMesh);

      // Build plate outline border (yellow accent!)
      const borderGeom = new THREE.EdgesGeometry(new THREE.BoxGeometry(bedW, 2.2, bedD));
      const borderMat = new THREE.LineBasicMaterial({ color: 0xf2cd37 });
      const borderLines = new THREE.LineSegments(borderGeom, borderMat);
      borderLines.position.set(0, -1.15, 0);
      group.add(borderLines);

      // 10mm grid lines on PEI bed
      const gridDivs = Math.round(Math.max(bedW, bedD) / 10);
      const grid = new THREE.GridHelper(Math.max(bedW, bedD), gridDivs, 0x3a4752, 0x2b353e);
      grid.scale.set(bedW / Math.max(bedW, bedD), 1, bedD / Math.max(bedW, bedD));
      grid.position.set(0, 0.02, 0);
      group.add(grid);

      if (plate) {
        // Cache geometries per (specKey, colorHex) for blazing fast 200-part plate rendering!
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
              metalness: 0.05,
            });
            matCache.set(placed.colorHex, mat);
          }

          const m = new THREE.Mesh(geom, mat);
          // Bed coordinates [0..bedW] x [0..bedD] -> centered Three.js [-bedW/2..+bedW/2] x [+bedD/2..-bedD/2]
          m.position.set(placed.x - bedW / 2, 0.05, -(placed.y - bedD / 2));
          if (placed.rotated) {
            m.rotation.y = Math.PI / 2;
          }
          m.castShadow = true;
          m.receiveShadow = true;
          group.add(m);
        }
      }

      controls.target.set(0, 4, 0);
      const dist = Math.max(bedW, bedD) * 1.12;
      camera.position.set(dist * 0.65, dist * 0.72, dist * 0.72);
    }
  }, [props, wireframe, cutawayEnabled, cutawayRatio]);

  // Reframe camera cleanly when switching part sizes in single-part mode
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
  }, [props.mode === 'part' ? props.mesh.stats.sizeX : 0, props.mode === 'part' ? props.mesh.stats.sizeY : 0, props.mode === 'part' ? props.mesh.stats.sizeZ : 0]);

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
        camera.position.set(dist * 0.65, dist * 0.72, dist * 0.72);
      }
    }
    controls.update();
  };

  if (props.mode === 'plate') {
    const { plate, printer } = props;
    return (
      <div className="viewport-shell plate-mode">
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
        <div className="viewport-overlay-tl">
          <span className="vp-pill">
            <Grid3X3 size={14} />
            {printer.brand} {printer.model} ({printer.bedX} × {printer.bedY} mm)
          </span>
          {plate && (
            <span className="vp-pill">
              <span className="zone-dot" style={{ background: plate.colorHex, marginRight: 2 }} />
              {plate.label} · {plate.parts.length} pcs · {plate.bedUsagePercent}% bed
            </span>
          )}
        </div>
        <div className="viewport-overlay-tr">
          <button className="brick-btn sm" onClick={() => setCameraPreset('iso')}>
            <Box size={13} /> 3D Iso
          </button>
          <button className="brick-btn sm" onClick={() => setCameraPreset('top')}>
            <Eye size={13} /> Top-Down
          </button>
        </div>
        <div className="viewport-overlay-bl">
          <span className="vp-pill" style={{ color: 'var(--muted)' }}>
            Drag to orbit · Scroll to zoom · Right-drag to pan
          </span>
        </div>
      </div>
    );
  }

  const { mesh, partTitle, colorMode, onColorModeChange, compact } = props;
  const { stats } = mesh;

  return (
    <div>
      <div className="card-header" style={{ padding: compact ? '9px 14px' : '11px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <h3 style={{ fontSize: compact ? '0.94rem' : '1.02rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {partTitle}
          </h3>
          <span className={`vp-pill ${stats.isManifold ? 'ok' : 'warn'}`} style={{ padding: '2px 7px' }}>
            {stats.isManifold ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {stats.isManifold ? 'Manifold OK' : `${stats.boundaryEdges} open edges`}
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

      <div
        className="viewport-shell"
        style={{ height: compact ? 310 : 395 }}
      >
        <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

        <div className="viewport-overlay-tl">
          <button
            className={`brick-btn sm ${viewFlipped ? 'blue' : ''}`}
            onClick={() => setCameraPreset(viewFlipped ? 'iso' : 'under')}
            title="Inspect underside anti-stud tubes & inner clutch walls"
          >
            <FlipVertical2 size={13} /> {viewFlipped ? 'Top view' : 'Underside clutch'}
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
        </div>

        <div className="viewport-overlay-tr">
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

        {cutawayEnabled && (
          <div
            style={{
              position: 'absolute',
              top: 50,
              right: 12,
              background: 'rgba(255,255,255,0.94)',
              border: '1.5px solid var(--line)',
              borderRadius: 8,
              padding: '6px 10px',
              width: 170,
              zIndex: 6,
            }}
          >
            <div style={{ fontSize: '0.7rem', fontWeight: 800, marginBottom: 4 }}>
              Section slice: {Math.round(cutawayRatio * 100)}%
            </div>
            <input
              type="range"
              className="brick-range"
              min={0.05}
              max={0.95}
              step={0.02}
              value={cutawayRatio}
              onChange={(e) => setCutawayRatio(parseFloat(e.target.value))}
            />
          </div>
        )}

        <div className="viewport-overlay-bl">
          <span className="vp-pill mono">
            {stats.sizeX.toFixed(1)} × {stats.sizeY.toFixed(1)} × {stats.sizeZ.toFixed(1)} mm
          </span>
          <span className="vp-pill">
            ~{stats.filamentGrams.toFixed(1)} g PLA · ~{stats.printMinutes} min
          </span>
          <span className="vp-pill mono" style={{ color: 'var(--muted)' }}>
            {stats.triangles.toLocaleString()} tris
          </span>
        </div>

        <div className="viewport-overlay-br">
          <span className="vp-pill" style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>
            Drag to turn · Scroll to zoom
          </span>
        </div>
      </div>

      {colorMode === 'fitZones' && (
        <div className="zone-legend-bar">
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
            Neutral body
          </span>
        </div>
      )}
    </div>
  );
};

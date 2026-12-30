"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { ArrowDownRight, Minus, Plus, Rotate3D } from "lucide-react";
import type { Group } from "three";

const frameColors = [
  { name: "Midnight", hex: "#17222d" },
  { name: "Tortoise", hex: "#865638" },
  { name: "Champagne", hex: "#c5a363" },
  { name: "Ocean", hex: "#117a7b" },
];

function FloatingFrame({ color, lensOpacity }: { color: string; lensOpacity: number }) {
  const frame = useRef<Group>(null);

  useFrame((state, delta) => {
    if (!frame.current) return;
    frame.current.rotation.y += delta * 0.18;
    frame.current.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.08;
  });

  return (
    <group ref={frame} scale={1.04} rotation={[0.08, -0.22, 0]}>
      {[-0.63, 0.63].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh>
            <torusGeometry args={[0.48, 0.065, 12, 72]} />
            <meshStandardMaterial color={color} metalness={0.72} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0, -0.025]}>
            <circleGeometry args={[0.42, 64]} />
            <meshPhysicalMaterial color="#b4e8e7" transparent opacity={lensOpacity} roughness={0.08} metalness={0.15} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[0.36, 0.075, 0.1]} />
        <meshStandardMaterial color={color} metalness={0.72} roughness={0.24} />
      </mesh>
      {[-1.28, 1.28].map((x) => (
        <mesh key={x} position={[x, 0.02, -0.42]} rotation={[0.05, x < 0 ? -0.16 : 0.16, 0]}>
          <boxGeometry args={[0.82, 0.065, 0.075]} />
          <meshStandardMaterial color={color} metalness={0.68} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[-0.3, 0.23, 0.055]} rotation={[0, 0, -0.32]}>
        <boxGeometry args={[0.38, 0.026, 0.014]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.65} />
      </mesh>
      <mesh position={[0.96, -0.5, 0.2]} rotation={[0, 0, -0.36]}>
        <boxGeometry args={[0.028, 0.27, 0.022]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.34} />
      </mesh>
    </group>
  );
}

export function InteractiveShowcase() {
  const [selected, setSelected] = useState(frameColors[0]);
  const [lensOpacity, setLensOpacity] = useState(0.35);
  const [zoom, setZoom] = useState(1);

  return (
    <section className="showcase-section" id="interactive-3d">
      <div className="showcase-copy">
        <span className="eyebrow eyebrow--light"><Rotate3D size={15} /> THE SIRI STUDIO</span>
        <h2>Find your<br /><em>perfect frame.</em></h2>
        <p>Take a closer look. Drag to turn this original 3D frame, adjust the finish and make it your own.</p>
        <div className="showcase-controls">
          <div className="showcase-control-group">
            <span>Frame finish</span>
            <div className="finish-swatches">
              {frameColors.map((color) => (
                <button
                  aria-label={`Set ${color.name} frame finish`}
                  aria-pressed={selected.name === color.name}
                  className={selected.name === color.name ? "is-selected" : ""}
                  key={color.name}
                  onClick={() => setSelected(color)}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                  type="button"
                />
              ))}
            </div>
          </div>
          <label className="lens-slider">
            <span>Lens tint <b>{Math.round(lensOpacity * 100)}%</b></span>
            <input
              max="0.8"
              min="0.1"
              onChange={(event) => setLensOpacity(Number(event.target.value))}
              step="0.05"
              type="range"
              value={lensOpacity}
            />
          </label>
        </div>
        <a className="button button--white" href="#trending">
          Explore frames <ArrowDownRight size={17} />
        </a>
        <p className="showcase-note">Interactive 3D preview · Virtual fit is approximate</p>
      </div>
      <div className="showcase-canvas">
        <div className="canvas-instruction"><span className="canvas-dot" /> DRAG TO ROTATE</div>
        <Canvas camera={{ position: [0, 0.2, 4 / zoom], fov: 36 }} dpr={[1, 1.6]} gl={{ antialias: true, alpha: true }}>
          <ambientLight intensity={1.7} />
          <directionalLight position={[3, 4, 5]} intensity={3.1} />
          <pointLight position={[-3, 1, 3]} color="#00c9b7" intensity={2.2} />
          <Suspense fallback={null}>
            <FloatingFrame color={selected.hex} lensOpacity={lensOpacity} />
            <ContactShadows position={[0, -0.9, 0]} opacity={0.34} scale={5} blur={2.6} far={2.3} />
          </Suspense>
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            maxPolarAngle={Math.PI / 1.8}
            minPolarAngle={Math.PI / 2.5}
            rotateSpeed={0.65}
          />
        </Canvas>
        <div className="canvas-zoom" aria-label="3D preview scale controls">
          <button type="button" aria-label="Zoom out" disabled={zoom <= 0.8} onClick={() => setZoom((value) => Math.max(0.8, value - 0.1))}><Minus size={15} /></button>
          <button type="button" aria-label="Zoom in" disabled={zoom >= 1.4} onClick={() => setZoom((value) => Math.min(1.4, value + 0.1))}><Plus size={15} /></button>
        </div>
        <span className="canvas-product-label">SIRI FORM 01 <span>ORIGINAL 3D MODEL</span></span>
      </div>
    </section>
  );
}

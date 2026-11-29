"use client";
import { CameraControls, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { Canvas, useFrame } from "@react-three/fiber";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { SceneState } from "./encodings";
import { colors, ParkScene, type Register } from "./park-scene";
import shots from "./shots.json";
import type { Shot, SitePlan } from "./types";

export const SHOTS = shots as Shot[];
export const shot = (id: string) => SHOTS.find((s) => s.id === id) ?? SHOTS[0];

/** Sets window.__sceneReady after the first rendered frame, for screenshot tests and still exports. */
function Ready() {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    (window as Window & { __sceneReady?: boolean }).__sceneReady = true;
  });
  return null;
}

export type ParkCanvasProps = {
  plan: SitePlan; state: SceneState; register: Register; initialShot?: string; playing?: boolean;
  selected?: string; onSelect?: (id: string) => void; clock?: () => number; still?: boolean;
  controls?: RefObject<CameraControls | null>; onContextLost?: () => void; dpr?: [number, number];
  preserve?: boolean; background?: boolean; dark?: boolean; drift?: boolean; effects?: boolean;
  /** extra scene content, e.g. labels pinned to assets */
  children?: ReactNode; zoom?: number; ground?: boolean;
  /** false: no orbit controls, the children drive the camera (the landing flight) */
  freeCamera?: boolean;
};

export default function ParkCanvas({ plan, state, register, initialShot = "park", playing = false, selected, onSelect,
  clock, still, controls, onContextLost, dpr = [1, 1.5], preserve = false, background = true, dark = false, drift = false, effects = true, children, zoom = 4, ground = true, freeCamera = true }: ParkCanvasProps) {
  const s = shot(initialShot);
  const c = colors(register, dark);
  const own = useRef<CameraControls | null>(null);
  // dropped automatically if the frame rate falls; off on a transparent canvas, where post-processing loses the alpha
  const [fx, setFx] = useState(effects && background);
  const strong = register === "marketing";
  const ref = controls ?? own;
  const lost = useRef(onContextLost);
  useEffect(() => { lost.current = onContextLost; }, [onContextLost]);
  return (
    <Canvas shadows="percentage" dpr={dpr} frameloop={playing ? "always" : "demand"} orthographic={!!s.orthographic}
      // an orthographic shot is the flat isometric cutaway for explanatory slides
      camera={s.orthographic ? { position: s.position, zoom, near: -2000, far: 2000 }
        : { position: s.position, fov: s.fov, near: 1, far: 2000 }}
      gl={{ preserveDrawingBuffer: preserve, antialias: true, alpha: !background }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost.current?.(); });
      }}>
      {background && <color attach="background" args={[c.sky]} />}
      {/* depth haze at night only: in light mode it would wash the pale park into the sky */}
      {background && dark && <fog attach="fog" args={[c.sky, 320, 700]} />}
      <PerformanceMonitor onDecline={() => setFx(false)} />
      <hemisphereLight args={[dark ? "#a5b4fc" : "#f8fafc", c.ground, dark ? 1.2 : 1.5]} />
      {dark && <directionalLight position={[-120, 60, -90]} intensity={0.8} color="#a78bfa" />}
      <directionalLight position={[80, 140, 60]} intensity={dark ? 1.1 : 1.4} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-150} shadow-camera-right={150} shadow-camera-top={150}
        shadow-camera-bottom={-150} shadow-camera-far={500} />
      <ParkScene plan={plan} state={state} register={register} selected={selected} onSelect={onSelect} clock={clock}
        still={still} dark={dark} ground={ground} />
      {children}
      {fx && (
        <Sparkles count={strong ? 220 : 90} scale={[260, 60, 200]} position={[0, 30, 0]} size={dark ? 3 : 1.6}
          speed={still ? 0 : 0.25} opacity={dark ? 0.7 : 0.35} color={dark ? "#c9c3ff" : "#6d28d9"} />
      )}
      {fx && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={dark ? (strong ? 1.5 : 1.1) : 0.3} luminanceThreshold={dark ? 0.3 : 0.85}
            luminanceSmoothing={0.2} />
          <Noise opacity={dark ? 0.03 : 0.02} premultiply />
          <Vignette darkness={dark ? 0.55 : 0.2} offset={0.3} />
        </EffectComposer>
      )}
      {freeCamera && (
        <>
          <CameraControls ref={ref} makeDefault minDistance={20} maxDistance={420} minPolarAngle={0.2}
            maxPolarAngle={Math.PI / 2.3} />
          <InitialTarget target={s.target} controls={ref} position={s.position} />
          {drift && <Drift controls={ref} />}
          {s.orthographic && <OrthoZoom controls={ref} zoom={zoom} />}
        </>
      )}
      <Ready />
    </Canvas>
  );
}

/** Keeps an orthographic shot's zoom in step with the size the page asks for (the hero fits the park to its stage). */
function OrthoZoom({ controls, zoom }: { controls: RefObject<CameraControls | null>; zoom: number }) {
  useEffect(() => { controls.current?.zoomTo(zoom, false); }, [controls, zoom]);
  return null;
}

/** A slow camera drift for the landing hero: about one degree a second, never a spin. */
function Drift({ controls }: { controls: RefObject<CameraControls | null> }) {
  useFrame((_, dt) => { controls.current?.rotate(dt * 0.017, 0, false); });
  return null;
}

function InitialTarget({ target, position, controls }: {
  target: [number, number, number]; position: [number, number, number]; controls?: RefObject<CameraControls | null>;
}) {
  useEffect(() => { controls?.current?.setLookAt(...position, ...target, false); }, [controls, position, target]);
  return null;
}

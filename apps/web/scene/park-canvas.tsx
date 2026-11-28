"use client";
import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useRef } from "react";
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
  preserve?: boolean; background?: boolean; dark?: boolean; drift?: boolean;
};

export default function ParkCanvas({ plan, state, register, initialShot = "park", playing = false, selected, onSelect,
  clock, still, controls, onContextLost, dpr = [1, 1.5], preserve = false, background = true, dark = false, drift = false }: ParkCanvasProps) {
  const s = shot(initialShot);
  const c = colors(register, dark);
  const own = useRef<CameraControls | null>(null);
  const ref = controls ?? own;
  const lost = useRef(onContextLost);
  useEffect(() => { lost.current = onContextLost; }, [onContextLost]);
  return (
    <Canvas shadows="percentage" dpr={dpr} frameloop={playing ? "always" : "demand"} orthographic={!!s.orthographic}
      // an orthographic shot is the flat isometric cutaway for explanatory slides
      camera={s.orthographic ? { position: s.position, zoom: 4, near: -2000, far: 2000 }
        : { position: s.position, fov: s.fov, near: 1, far: 2000 }}
      gl={{ preserveDrawingBuffer: preserve, antialias: true, alpha: !background }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost.current?.(); });
      }}>
      {background && <color attach="background" args={[c.sky]} />}
      <hemisphereLight args={["#f8fafc", c.ground, dark ? 1.0 : 1.5]} />
      <directionalLight position={[80, 140, 60]} intensity={register === "marketing" ? 1.6 : 1.2} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-150} shadow-camera-right={150} shadow-camera-top={150}
        shadow-camera-bottom={-150} shadow-camera-far={500} />
      <ParkScene plan={plan} state={state} register={register} selected={selected} onSelect={onSelect} clock={clock}
        still={still} dark={dark} />
      <CameraControls ref={ref} makeDefault minDistance={20} maxDistance={420} minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.3} />
      <InitialTarget target={s.target} controls={ref} position={s.position} />
      {drift && <Drift controls={ref} />}
      <Ready />
    </Canvas>
  );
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

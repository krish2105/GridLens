"use client";
import { Edges } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Flow, SceneState } from "./encodings";
import type { Box, SitePlan } from "./types";

export type Register = "operator" | "marketing";

/** Kept in step with app/globals.css (aurora glass). Normal flows glow cyan; amber marks warnings and red marks faults,
 *  and both glow brighter than the flows, so an alarm always stands out (ISA-101 still holds inside the glow). */
export const PALETTE = {
  light: { ground: "#d9ddf0", road: "#b8bfdc", building: "#f6f7fd", roof: "#c6cbe4", flow: "#0e7490", select: "#6d28d9",
    alert: "#f59e0b", fault: "#e11d48", pv: "#1f2b63", container: "#ffffff", sky: "#eef0fb", ghost: "#6d28d9",
    window: "#e0f7ff", glow: 0.45 },
  dark: { ground: "#0e1328", road: "#1a2042", building: "#343c6e", roof: "#454e8a", flow: "#67e8f9", select: "#a78bfa",
    alert: "#fbbf24", fault: "#fb7185", pv: "#1c2c74", container: "#e8ecff", sky: "#070912", ghost: "#a78bfa",
    window: "#67e8f9", glow: 1.6 },
} as const;
export type Colors = (typeof PALETTE)[keyof typeof PALETTE];
/** Colours follow the app's light or dark theme; the register only changes how strong the effects are. */
export const colors = (_register: Register, dark = false): Colors => (dark ? PALETTE.dark : PALETTE.light);

type Pt = [number, number];
const centre = (b: Box): Pt => [b.x, b.z];

/** Where each cable starts and ends: the bus, the middle PV roof, or the object's centre. */
export function endpoint(plan: SitePlan, id: string): Pt {
  if (id === "BUS") return [plan.bus.x, plan.bus.z];
  if (id === "PV") {
    const roofs = plan.tenants.filter((t) => t.pvRoof);
    return centre(roofs[Math.floor(roofs.length / 2)].building);
  }
  if (id === plan.battery.id) return centre(plan.battery.box);
  if (id === plan.substation.id) return centre(plan.substation.box);
  const g = plan.gensets.find((x) => x.id === id);
  if (g) return centre(g.box);
  const t = plan.tenants.find((x) => x.id === id);
  if (t) return centre(t.building);
  throw new Error(`unknown endpoint ${id}`);
}

/** An L-shaped cable route at trench height: along x first, then along z. */
export function cablePath(a: Pt, b: Pt, y = 0.6): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const p0 = new THREE.Vector3(a[0], y, a[1]);
  const p1 = new THREE.Vector3(b[0], y, a[1]);
  const p2 = new THREE.Vector3(b[0], y, b[1]);
  if (p0.distanceTo(p1) > 0.01) path.add(new THREE.LineCurve3(p0, p1));
  if (p1.distanceTo(p2) > 0.01) path.add(new THREE.LineCurve3(p1, p2));
  return path;
}

function Block({ name, b, color, ghosted = false, running = false, onSelect, children, ghost = "#64748b" }: {
  name: string; b: Box; color: string; ghosted?: boolean; running?: boolean; onSelect?: (id: string) => void;
  children?: React.ReactNode; ghost?: string;
}) {
  return (
    <group position={[b.x, 0, b.z]}>
      <mesh name={name} userData={{ ghosted, running }} position={[0, b.h / 2, 0]} castShadow receiveShadow
        onClick={(e) => { e.stopPropagation(); onSelect?.(name); }}>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color={color} roughness={0.85} metalness={0.05} transparent={ghosted}
          opacity={ghosted ? 0.12 : 1} depthWrite={!ghosted} />
        {/* a shed building is drawn as a faint outline, so it reads as "not supplied" on any background */}
        {ghosted && <Edges color={ghost} />}
      </mesh>
      {children}
    </group>
  );
}

/** Rooftop solar as one instanced mesh per roof: regular rows of panels, never a single texture. */
function SolarRoof({ id, b, color }: { id: string; b: Box; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cols = Math.floor((b.w - 4) / 2.2), rows = Math.floor((b.d - 4) / 1.4);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0));
    let i = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      m.compose(new THREE.Vector3(-b.w / 2 + 2 + c * 2.2 + 1, b.h + 0.35, -b.d / 2 + 2 + r * 1.4 + 0.6), q,
        new THREE.Vector3(1, 1, 1));
      ref.current?.setMatrixAt(i++, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [b, cols, rows]);
  return (
    <instancedMesh ref={ref} name={`${id}-pv`} args={[undefined, undefined, rows * cols]} castShadow>
      <boxGeometry args={[2, 0.08, 1.2]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.4} />
    </instancedMesh>
  );
}

/** Particles along a cable. Their position is a pure function of the playhead (clock), never of frame time, so a
 *  still or a video frame at a given step always looks the same. Under reduced motion: one static arrow. */
function FlowLine({ id, path, flow, color, fault, glow, clock, still }: {
  id: string; path: THREE.CurvePath<THREE.Vector3>; flow: Flow; color: string; fault: string; glow: number;
  clock?: () => number; still?: boolean;
}) {
  const tube = useMemo(() => new THREE.TubeGeometry(path, 32, 0.12 + 0.35 * flow.width, 6, false), [path, flow.width]);
  const count = flow.density > 0 ? Math.max(2, Math.round(4 + 10 * flow.density)) : 0;
  const dots = useRef<THREE.InstancedMesh>(null);
  const place = (t: number) => {
    if (!dots.current || count === 0) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      let u = (i / count + t * (0.15 + 0.5 * flow.density)) % 1;
      if (flow.direction < 0) u = 1 - u;
      m.setPosition(path.getPointAt(u));
      dots.current.setMatrixAt(i, m);
    }
    dots.current.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => place(clock?.() ?? 0));
  useFrame(() => { if (!still) place(clock?.() ?? 0); });
  const mid = path.getPointAt(0.5), ahead = path.getPointAt(flow.direction < 0 ? 0.45 : 0.55);
  const look = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0),
    ahead.clone().sub(mid).normalize()), [mid, ahead]);
  const tint = flow.abnormal ? fault : color;            // red marks only an abnormal cable, and glows brightest
  return (
    <group name={`flow-${id}`}>
      <mesh geometry={tube}>
        <meshStandardMaterial color={tint} emissive={tint} roughness={0.5} transparent
          emissiveIntensity={(flow.abnormal ? 2.2 : flow.density > 0 ? 1 : 0.15) * glow}
          opacity={flow.density > 0 || flow.abnormal ? 0.95 : 0.3} />
      </mesh>
      {count > 0 && !still && (
        <instancedMesh ref={dots} args={[undefined, undefined, count]}>
          <sphereGeometry args={[0.35 + 0.4 * flow.width, 10, 8]} />
          <meshBasicMaterial color={tint} toneMapped={false} />
        </instancedMesh>
      )}
      {count > 0 && still && (
        <mesh position={mid} quaternion={look}>
          <coneGeometry args={[1, 2.4, 8]} />
          <meshBasicMaterial color={tint} />
        </mesh>
      )}
    </group>
  );
}

export function ParkScene({ plan, state, register, selected, onSelect, clock, still = false, dark = false, ground = true }: {
  plan: SitePlan; state: SceneState; register: Register; selected?: string; onSelect?: (id: string) => void;
  clock?: () => number; still?: boolean; dark?: boolean; ground?: boolean;
}) {
  const c = colors(register, dark);
  const tint = (id: string, base: string = c.building) => (id === selected ? c.select : base);
  const paths = useMemo(() => Object.fromEntries(plan.cables.map((k) =>
    [k.id, cablePath(endpoint(plan, k.from), endpoint(plan, k.to))])), [plan]);
  const lit = !state.blackout;
  return (
    <group name="park">
      {ground ? (
        <mesh name="ground" rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[plan.halfSize[0] * 2, plan.halfSize[1] * 2]} />
          <meshStandardMaterial color={c.ground} roughness={1} />
        </mesh>
      ) : (
        // a thick slab, so the park reads as a floating diorama
        <mesh name="ground" position={[0, -3, 0]} receiveShadow castShadow>
          <boxGeometry args={[plan.halfSize[0] * 2, 6, plan.halfSize[1] * 2]} />
          <meshStandardMaterial color={c.ground} roughness={1} />
        </mesh>
      )}
      <mesh name="road" rotation-x={-Math.PI / 2} position={[plan.bus.x - 5, 0.02, 0]} receiveShadow>
        <planeGeometry args={[8, plan.halfSize[1] * 2]} />
        <meshStandardMaterial color={c.road} roughness={1} />
      </mesh>

      {plan.tenants.map((t) => {
        const shed = state.shedTenants.includes(t.id);
        const b = t.building;
        return (
          <Block key={t.id} name={t.id} b={b} color={tint(t.id)} ghosted={shed} onSelect={onSelect} ghost={c.ghost}>
            {!shed && (
              <mesh name={`${t.id}-roof`} position={[0, b.h + 0.15, 0]} castShadow>
                <boxGeometry args={[b.w + 0.6, 0.3, b.d + 0.6]} />
                <meshStandardMaterial color={c.roof} roughness={0.7} />
              </mesh>
            )}
            {t.pvRoof && !shed && <SolarRoof id={t.id} b={b} color={c.pv} />}
            {/* windows glow while the building is supplied; dark in a blackout or when shed */}
            {!shed && <mesh name={`${t.id}-windows`} position={[0, b.h * 0.55, b.d / 2 + 0.05]}>
              <planeGeometry args={[b.w * 0.8, b.h * 0.18]} />
              <meshStandardMaterial color={lit && !shed ? c.window : "#1e293b"}
                emissive={lit && !shed ? c.window : "#000000"} emissiveIntensity={lit && !shed ? 0.6 * c.glow : 0} />
            </mesh>}
            {shed && (
              <mesh name={`${t.id}-shed-marker`} position={[0, b.h + 5, 0]} rotation-x={Math.PI}>
                <coneGeometry args={[2, 4, 4]} />
                <meshBasicMaterial color={c.alert} toneMapped={false} />
              </mesh>
            )}
          </Block>
        );
      })}

      <Block name={plan.battery.id} b={plan.battery.box} color={tint(plan.battery.id, c.container)} onSelect={onSelect}>
        {/* state of charge as a fill bar on the container's side: grey, amber only when low */}
        <mesh name="soc-track" position={[0, plan.battery.box.h / 2, plan.battery.box.d / 2 + 0.06]}>
          <planeGeometry args={[plan.battery.box.w * 0.9, 0.5]} />
          <meshBasicMaterial color={c.road} />
        </mesh>
        <mesh name="soc-fill" position={[-plan.battery.box.w * 0.45 * (1 - state.soc), plan.battery.box.h / 2,
          plan.battery.box.d / 2 + 0.07]}>
          <planeGeometry args={[Math.max(plan.battery.box.w * 0.9 * state.soc, 0.01), 0.5]} />
          <meshBasicMaterial color={state.socLow ? c.alert : c.flow} toneMapped={false} />
        </mesh>
      </Block>

      {plan.gensets.map((g, i) => {
        const running = i < state.gensetsRunning;
        return (
          <Block key={g.id} name={g.id} b={g.box} color={tint(g.id, c.roof)} running={running} onSelect={onSelect}>
            <mesh name={`${g.id}-stack`} position={[g.box.w / 2 - 0.6, g.box.h + 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 2.4, 12]} />
              <meshStandardMaterial color="#9ca3af" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh name={`${g.id}-status`} position={[-g.box.w / 2 + 0.6, g.box.h + 0.2, 0]}>
              <sphereGeometry args={[0.25, 12, 8]} />
              <meshBasicMaterial color={running ? c.alert : "#334155"} toneMapped={false} />
            </mesh>
          </Block>
        );
      })}

      <Block name={plan.substation.id} b={{ ...plan.substation.box, h: 0.4 }} color={tint(plan.substation.id, c.road)}
        onSelect={onSelect}>
        {[-6, 0, 6].map((x) => (
          <mesh key={x} name={`${plan.substation.id}-tower`} position={[x, plan.substation.box.h / 2 + 0.4, -4]} castShadow>
            <boxGeometry args={[0.5, plan.substation.box.h, 0.5]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
        <mesh name={`${plan.substation.id}-transformer`} position={[0, 1.6, 3]} castShadow>
          <boxGeometry args={[4, 2.4, 3]} />
          <meshStandardMaterial color={state.islanded ? c.fault : c.roof} roughness={0.6}
            emissive={state.islanded ? c.fault : "#000000"} emissiveIntensity={state.islanded ? 1.5 * c.glow : 0} />
        </mesh>
      </Block>

      <Block name={plan.controlRoom.id} b={plan.controlRoom.box} color={tint(plan.controlRoom.id)} onSelect={onSelect} />

      {plan.cables.map((k) => {
        const f = state.flows.find((x) => x.id === k.id);
        return f ? <FlowLine key={k.id} id={k.id} path={paths[k.id]} flow={f} color={c.flow} fault={c.fault} glow={c.glow}
          clock={clock} still={still} /> : null;
      })}
    </group>
  );
}

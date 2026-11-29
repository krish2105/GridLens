"use client";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import * as THREE from "three";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The landing flight through the park (after Veracite's vault): the camera glides along one smooth path while it looks
 *  at points on a second path; scroll progress 0..1 picks the point. Park coordinates: sheds at x≈-55, bus (10,10),
 *  battery (15,10), gensets (45,0..8), substation (85,10), control room (20,30). */
export const CAMERA_PATH = new THREE.CatmullRomCurve3([
  v(-175, 85, -125),  // high above the sheds' far corner
  v(-100, 60, -90),   // gliding along the rooftop solar
  v(-35, 52, -50),    // crossing over the sheds
  v(25, 46, -62),     // towards the bus and the battery
  v(88, 42, -52),     // along the gensets, the cable route east
  v(145, 48, 32),     // past the substation, the grid connection
  v(80, 44, 85),      // swinging back to the battery
  v(30, 120, 190),    // rising to the whole park
], false, "centripetal");

export const LOOK_PATH = new THREE.CatmullRomCurve3([
  v(-55, 6, -10), v(-55, 10, 10), v(0, 4, 10), v(15, 2, 10), v(70, 3, 8), v(85, 3, 10), v(15, 2, 10), v(5, 0, 5),
], false, "centripetal");

/** Damped, so a fast scroll eases in instead of jumping. Reads progress from a ref: no React render per frame. */
export function FlightRig({ progress }: { progress: RefObject<number> }) {
  const look = useRef(LOOK_PATH.getPoint(0));
  const target = useRef(new THREE.Vector3());
  const at = useRef(new THREE.Vector3());
  useFrame(({ camera }, dt) => {
    const t = THREE.MathUtils.clamp(progress.current ?? 0, 0, 1);
    const k = 1 - Math.exp(-dt * 5);
    CAMERA_PATH.getPoint(t, target.current);
    LOOK_PATH.getPoint(t, at.current);
    camera.position.lerp(target.current, k);
    look.current.lerp(at.current, k);
    camera.lookAt(look.current);
  });
  return null;
}

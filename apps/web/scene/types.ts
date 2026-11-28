export type Box = { x: number; z: number; w: number; d: number; h: number };   // metres; x east, z south
export type SitePlan = {
  halfSize: [number, number];
  bus: { x: number; z: number };
  tenants: { id: string; name: string; building: Box; pvRoof: boolean }[];
  battery: { id: string; box: Box };
  gensets: { id: string; box: Box }[];
  substation: { id: string; box: Box };
  controlRoom: { id: string; box: Box };
  cables: { id: string; from: string; to: string }[];
};
export type Shot = { id: string; position: [number, number, number]; target: [number, number, number];
  fov: number; orthographic?: boolean };

// The fields of the simulator's StepRecord (Plan 2 Task 9) that the scene reads. Battery: positive = discharge.
export type StepRecord = {
  k: number; grid_available: boolean; soc: number; load_kw: number; pv_kw: number; pv_used_kw: number;
  battery_kw: number; grid_import_kw: number; grid_export_kw: number; diesel_kw: number; diesel_on: number;
  shed_kw: number; tenant_demand_kw: number[]; shed_by_tenant: number[]; stages_tripped: number[];
};
export type StepPayload = { k: number; record: StepRecord; explanation: string[]; actions: unknown[] };

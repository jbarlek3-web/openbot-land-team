import type { OfficeStatus } from "./office.status";

/**
 * 3D office scene contract. The GLB is produced in Blender (see
 * docs/OFFICE-ENHANCEMENT-PLAN.md) and must keep these names:
 *   - robots are nodes Agent01 … Agent22, matching agent catalog numbers 1 … 22
 *   - 44 clips (AgentXX_Anim + AgentXX_Root), all played together, looping
 *   - roof sign nodes RoofSignPanel / RoofSignText
 *
 * The asset file name carries the first 8 hex chars of its sha256 so it can be
 * cached as immutable; replacing the model means a new file name here.
 */
export const OFFICE_MODEL = {
  url: "/assets/office/office-web-f9523c41.glb",
  sha256: "f9523c417deca0a52221a73e354f368eb20d15809c7c07f1cdccfbab8e030bbf",
  /** Used for the progress bar when the response has no Content-Length. */
  bytes: 6_769_360,
  expectedClips: 44,
  agentCount: 22,
} as const;

export const OFFICE_GREETING_AUDIO = "/assets/office/welcome-agent22.mp3";

export const OFFICE_CAMERA = {
  fov: 42,
  portraitFov: 62,
  position: [-11.5, 8.8, 16.5] as const,
  target: [0, 2.15, 0] as const,
  minDistance: 4,
  maxDistance: 45,
};

const AGENT_NODE = /^Agent(\d{2})$/;

/** "Agent07" → 7. Anything else (meshes, bones, "Agent07_Anim") → null. */
export function agentNumberFromNodeName(name: string | null | undefined): number | null {
  const match = AGENT_NODE.exec(name ?? "");
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 1 && value <= OFFICE_MODEL.agentCount ? value : null;
}

/** 7 → "Agent07". */
export function agentNodeName(agentNumber: number): string {
  return `Agent${String(agentNumber).padStart(2, "0")}`;
}

/** Minimal parent-chain shape so picking logic is testable without three.js. */
export interface NamedNode {
  name: string;
  parent: NamedNode | null;
}

/** Walk from a picked mesh up to its owning robot, if any. */
export function findAgentNumber(node: NamedNode | null): number | null {
  let current: NamedNode | null = node;
  while (current) {
    const value = agentNumberFromNodeName(current.name);
    if (value !== null) return value;
    current = current.parent;
  }
  return null;
}

export interface OfficeAgent {
  number: number;
  slug: string;
  name: string;
  division: string;
  queueCount: number;
  openTasks: number;
  blockedTasks: number;
  pendingApprovals: number;
  status: OfficeStatus;
}

export interface OfficeActivityItem {
  id: string;
  /** ISO timestamp. */
  at: string;
  actor: string;
  /** Robot number when the actor is one of the 22 agents. */
  agentNumber: number | null;
  summary: string;
  result: string;
}

/**
 * Lighting layered on top of the GLB's own 9 punctual lights. Kept low so the
 * white interior does not blow out under ACES tone mapping.
 */
export const OFFICE_LIGHTING = {
  exposure: 0.8,
  hemisphere: 0.35,
  key: 0.7,
  /**
   * Multiplier for the GLB's own punctual lights. Blender exports light power
   * in physical units that three.js reads as far too bright, which blows the
   * white interior out. Fix at the source in Blender (see the office-web-export
   * skill), then set this back to 1.
   */
  modelLightScale: 0.25,
};

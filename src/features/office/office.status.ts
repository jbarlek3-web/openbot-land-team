/**
 * Pure status rules for the office scene. Kept free of database and three.js
 * imports so the precedence is unit-tested and shared by server and client.
 */
export const OFFICE_STATUSES = ["awaiting_approval", "blocked", "working", "idle"] as const;
export type OfficeStatus = (typeof OFFICE_STATUSES)[number];

export interface AgentWorkload {
  queueCount: number;
  openTasks: number;
  blockedTasks: number;
  pendingApprovals: number;
}

/**
 * One status per robot, most urgent first: something waiting on J. Barlek
 * outranks a blocked task, which outranks ordinary work.
 */
export function deriveOfficeStatus(load: AgentWorkload): OfficeStatus {
  if (load.pendingApprovals > 0) return "awaiting_approval";
  if (load.blockedTasks > 0) return "blocked";
  if (load.queueCount > 0 || load.openTasks > 0) return "working";
  return "idle";
}

export const OFFICE_STATUS_STYLE: Record<OfficeStatus, { label: string; color: number; css: string }> = {
  awaiting_approval: { label: "Awaiting your approval", color: 0xf2b84b, css: "#f2b84b" },
  blocked: { label: "Blocked task", color: 0xe0605a, css: "#e0605a" },
  working: { label: "Working", color: 0x3fc59a, css: "#3fc59a" },
  idle: { label: "Idle", color: 0x5b6b80, css: "#5b6b80" },
};

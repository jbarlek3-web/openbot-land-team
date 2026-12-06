import { describe, expect, it } from "vitest";
import { deriveOfficeStatus, OFFICE_STATUSES, OFFICE_STATUS_STYLE } from "./office.status";

const none = { queueCount: 0, openTasks: 0, blockedTasks: 0, pendingApprovals: 0 };

describe("office status precedence", () => {
  it("is idle with nothing assigned", () => {
    expect(deriveOfficeStatus(none)).toBe("idle");
  });

  it("is working with a queue or open tasks", () => {
    expect(deriveOfficeStatus({ ...none, queueCount: 2 })).toBe("working");
    expect(deriveOfficeStatus({ ...none, openTasks: 1 })).toBe("working");
  });

  it("puts a blocked task above ordinary work", () => {
    expect(deriveOfficeStatus({ ...none, queueCount: 5, blockedTasks: 1 })).toBe("blocked");
  });

  it("puts a pending approval above everything", () => {
    expect(deriveOfficeStatus({ queueCount: 5, openTasks: 3, blockedTasks: 2, pendingApprovals: 1 })).toBe("awaiting_approval");
  });

  it("has a style for every status", () => {
    for (const status of OFFICE_STATUSES) expect(OFFICE_STATUS_STYLE[status].label).toBeTruthy();
  });
});

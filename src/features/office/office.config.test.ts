import { describe, expect, it } from "vitest";
import { agentNodeName, agentNumberFromNodeName, findAgentNumber, OFFICE_MODEL, type NamedNode } from "./office.config";

describe("office scene contract", () => {
  it("maps robot node names to catalog numbers", () => {
    expect(agentNumberFromNodeName("Agent01")).toBe(1);
    expect(agentNumberFromNodeName("Agent22")).toBe(22);
  });

  it("rejects clip names, out-of-range numbers and other nodes", () => {
    expect(agentNumberFromNodeName("Agent07_Anim")).toBeNull();
    expect(agentNumberFromNodeName("Agent00")).toBeNull();
    expect(agentNumberFromNodeName("Agent23")).toBeNull();
    expect(agentNumberFromNodeName("RoofSignText")).toBeNull();
    expect(agentNumberFromNodeName(undefined)).toBeNull();
  });

  it("round-trips numbers to node names", () => {
    for (let n = 1; n <= OFFICE_MODEL.agentCount; n += 1) {
      expect(agentNumberFromNodeName(agentNodeName(n))).toBe(n);
    }
  });

  it("walks from a picked mesh up to the owning robot", () => {
    const robot: NamedNode = { name: "Agent03", parent: { name: "Scene", parent: null } };
    const bone: NamedNode = { name: "mixamorig:Spine", parent: robot };
    const mesh: NamedNode = { name: "Robot_Body.004", parent: bone };
    expect(findAgentNumber(mesh)).toBe(3);
    expect(findAgentNumber({ name: "Desk.012", parent: null })).toBeNull();
  });

  it("keeps the hashed asset name in step with its checksum", () => {
    expect(OFFICE_MODEL.url).toContain(OFFICE_MODEL.sha256.slice(0, 8));
  });
});

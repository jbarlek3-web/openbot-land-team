import { describe, expect, it } from "vitest";
import { decodePcm16Base64, downsampleTo24k, encodePcm16Base64 } from "./audio";

describe("downsampleTo24k", () => {
  it("halves 48 kHz input and keeps the duration", () => {
    const input = new Float32Array(4800).fill(0.5);
    const output = downsampleTo24k(input, 48_000);
    expect(output.length).toBe(2400);
    expect(output[100]).toBeCloseTo(0.5, 5);
  });

  it("passes 24 kHz input through untouched", () => {
    const input = new Float32Array(10);
    expect(downsampleTo24k(input, 24_000)).toBe(input);
  });
});

describe("PCM16 base64", () => {
  it("clamps samples and round-trips through base64", () => {
    const encoded = encodePcm16Base64(new Float32Array([0, 1, -1, 2]));
    const decoded = decodePcm16Base64(encoded);
    expect(Array.from(decoded)).toEqual([0, 32767, -32768, 32767]);
  });
});

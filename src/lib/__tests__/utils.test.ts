import { describe, it, expect } from "vitest";
import { slugify, formatDuration, formatPercent, clamp } from "@/lib/utils";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Seat Allocation System")).toBe("seat-allocation-system");
  });
  it("strips special characters", () => {
    expect(slugify("AI Mentor!! (v2)")).toBe("ai-mentor-v2");
  });
  it("trims leading/trailing hyphens", () => {
    expect(slugify("  --Hello--  ")).toBe("hello");
  });
});

describe("formatDuration", () => {
  it("formats seconds", () => {
    expect(formatDuration(45)).toBe("45s");
  });
  it("formats minutes and seconds", () => {
    expect(formatDuration(725)).toBe("12m 5s");
  });
  it("handles null", () => {
    expect(formatDuration(null)).toBe("—");
  });
  it("formats hours", () => {
    expect(formatDuration(3600)).toBe("1h");
  });
});

describe("formatPercent", () => {
  it("uses two digits by default", () => {
    expect(formatPercent(99.816)).toBe("99.82%");
  });
});

describe("clamp", () => {
  it("clamps within bounds", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});

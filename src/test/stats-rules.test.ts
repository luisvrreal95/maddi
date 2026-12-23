import { describe, expect, it } from "vitest";

import { blockProblem, daysRun, isRunning, monthlyImpressions, occupancyPercent } from "@/lib/stats-rules";

describe("stats rules", () => {
  it("estimates monthly impressions as daily × 30", () => {
    expect(monthlyImpressions(18000)).toBe(540000);
  });

  it("gives occupancy as the share of billboards with a running campaign", () => {
    expect(occupancyPercent(4, 1)).toBe(25);
    expect(occupancyPercent(3, 2)).toBe(67);
    expect(occupancyPercent(0, 0)).toBe(0);
  });

  it("counts only campaigns that have started", () => {
    expect(daysRun("2027-02-10", "2027-03-10", "2027-02-01")).toBe(0);
    expect(daysRun("2027-02-10", "2027-03-10", "2027-02-10")).toBe(1);
    expect(daysRun("2027-02-10", "2027-03-10", "2027-02-19")).toBe(10);
    expect(daysRun("2027-02-10", "2027-02-19", "2027-06-01")).toBe(10);
    expect(isRunning("2027-02-10", "2027-03-10", "2027-02-01")).toBe(false);
    expect(isRunning("2027-02-10", "2027-03-10", "2027-03-10")).toBe(true);
    expect(isRunning("2027-02-10", "2027-03-10", "2027-03-11")).toBe(false);
  });

  it("blocks a single day or a range, never a range that ends before it starts", () => {
    expect(blockProblem("2027-02-10", "2027-02-10")).toBeNull();
    expect(blockProblem("2027-02-10", "2027-02-15")).toBeNull();
    expect(blockProblem("2027-02-10", "2027-02-09")).toMatch(/anterior/);
    expect(blockProblem("", "2027-02-09")).toMatch(/Elige/);
  });
});

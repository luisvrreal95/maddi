import { describe, expect, it } from "vitest";

import { bookingProblem, bookingTotal, campaignDays, monthsEquivalent, rangesOverlap } from "@/lib/booking-rules";

const ok = {
  startDate: "2027-02-01",
  endDate: "2027-03-03",
  message: "Queremos anunciar la apertura de nuestra tienda.",
  today: "2027-01-10",
  minCampaignDays: 30,
  minAdvanceDays: 7,
};

describe("booking rules", () => {
  it("counts the campaign in real days", () => {
    expect(campaignDays("2027-02-01", "2027-03-03")).toBe(30);
    expect(campaignDays("2027-02-20", "2027-02-21")).toBe(1);
  });

  it("uses days / 30 rounded to 2 decimals as the monthly equivalence", () => {
    expect(monthsEquivalent(45)).toBe(1.5);
    expect(monthsEquivalent(20)).toBe(0.67);
  });

  it("derives the total from that equivalence", () => {
    expect(bookingTotal(30, 11000)).toBe(11000);
    expect(bookingTotal(45, 4000)).toBe(6000);
    expect(bookingTotal(20, 5900)).toBe(3953);
  });

  it("accepts a request that meets every rule", () => {
    expect(bookingProblem(ok)).toBeNull();
  });

  it("requires a message of at least 20 characters", () => {
    expect(bookingProblem({ ...ok, message: "Muy corto" })).toContain("20 caracteres");
  });

  it("requires the campaign to reach the billboard's minimum days", () => {
    expect(bookingProblem({ ...ok, endDate: "2027-02-15" })).toContain("30 días");
  });

  it("requires 7 days of advance when the billboard sets none", () => {
    expect(bookingProblem({ ...ok, today: "2027-01-28", minAdvanceDays: null })).toContain("7 días");
    expect(bookingProblem({ ...ok, today: "2027-01-25", minAdvanceDays: null })).toBeNull();
  });

  it("requires the end after the start", () => {
    expect(bookingProblem({ ...ok, endDate: "2027-02-01" })).toContain("posterior");
  });

  it("treats touching ranges as overlapping", () => {
    expect(rangesOverlap("2027-02-01", "2027-02-10", "2027-02-10", "2027-02-20")).toBe(true);
    expect(rangesOverlap("2027-02-01", "2027-02-09", "2027-02-10", "2027-02-20")).toBe(false);
  });
});

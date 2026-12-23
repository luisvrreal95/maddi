import { describe, expect, it } from "vitest";

import { billboardProblem, isDigitalFor, photoProblem, suggestedPlaces } from "@/lib/billboard-rules";

const ok = {
  title: "Justo Sierra 1",
  pricePerMonth: 11000,
  address: "Blvd. Justo Sierra, Mexicali",
  widthM: 12,
  heightM: 7,
  photos: [],
  relationship: "owner" as const,
  authorizationConfirmed: false,
};

describe("billboard publishing rules", () => {
  it("lets a legal owner publish without photos", () => {
    expect(billboardProblem(ok)).toBeNull();
  });

  it("needs a name, a price, a location and a size", () => {
    expect(billboardProblem({ ...ok, title: "  " })).toMatch(/nombre/);
    expect(billboardProblem({ ...ok, pricePerMonth: 0 })).toMatch(/precio/);
    expect(billboardProblem({ ...ok, address: "" })).toMatch(/ubicación/);
    expect(billboardProblem({ ...ok, heightM: 0 })).toMatch(/alto/);
  });

  it("allows at most 6 photos", () => {
    expect(billboardProblem({ ...ok, photos: Array(6).fill("x") })).toBeNull();
    expect(billboardProblem({ ...ok, photos: Array(7).fill("x") })).toMatch(/Máximo 6/);
  });

  it("makes administrators and brokers confirm their authorization", () => {
    expect(billboardProblem({ ...ok, relationship: "broker" })).toMatch(/autorización/);
    expect(billboardProblem({ ...ok, relationship: "admin" })).toMatch(/autorización/);
    expect(billboardProblem({ ...ok, relationship: "broker", authorizationConfirmed: true })).toBeNull();
  });

  it("treats a digital screen as digital whatever the switch says", () => {
    expect(isDigitalFor("pantalla_digital", false)).toBe(true);
    expect(isDigitalFor("mupi", false)).toBe(false);
    expect(isDigitalFor("mupi", true)).toBe(true);
  });

  it("accepts only images of up to 5 MB", () => {
    expect(photoProblem("image/jpeg", 5 * 1024 * 1024)).toBeNull();
    expect(photoProblem("image/jpeg", 5 * 1024 * 1024 + 1)).toMatch(/5MB/);
    expect(photoProblem("application/pdf", 10)).toMatch(/imágenes/);
  });

  it("suggests places from what is found nearby", () => {
    expect(
      suggestedPlaces([
        { name: "Universidades", count: 2 },
        { name: "Parques", count: 0 },
        { name: "Bancos", count: 1 },
      ]),
    ).toEqual(["Escuelas", "Oficinas"]);
  });
});

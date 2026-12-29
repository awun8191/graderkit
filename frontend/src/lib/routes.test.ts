import { describe, expect, it } from "vitest";

import {
  isProjectsRoute,
  isProvidersRoute,
  projectIdFromRoute,
} from "./routes";

describe("projectIdFromRoute", () => {
  it("matches the known project routes", () => {
    expect(projectIdFromRoute("/projects/1")).toBe(1);
    expect(projectIdFromRoute("/projects/12/data")).toBe(12);
    expect(projectIdFromRoute("/projects/1/data/import")).toBe(1);
    expect(projectIdFromRoute("/projects/1/evaluators")).toBe(1);
    expect(projectIdFromRoute("/projects/1/evaluators/7")).toBe(1);
    expect(projectIdFromRoute("/projects/1/runs")).toBe(1);
    expect(projectIdFromRoute("/projects/1/runs/100")).toBe(1);
    expect(projectIdFromRoute("/projects/1/data/")).toBe(1);
  });

  it("rejects unknown paths under a project", () => {
    expect(projectIdFromRoute("/projects")).toBeNull();
    expect(projectIdFromRoute("/projects/1/unknown")).toBeNull();
    expect(projectIdFromRoute("/projects/1/data/unknown")).toBeNull();
    expect(projectIdFromRoute("/projects/1/data/import/extra")).toBeNull();
    expect(projectIdFromRoute("/projects/1/evaluators/extra")).toBeNull();
    expect(projectIdFromRoute("/projects/1/evaluators/7/extra")).toBeNull();
    expect(projectIdFromRoute("/projects/1/runs/extra")).toBeNull();
    expect(projectIdFromRoute("/projects/1/runs/100/extra")).toBeNull();
    expect(projectIdFromRoute("/settings/providers/extra")).toBeNull();
  });
});

describe("route helpers", () => {
  it("matches only the exact providers route", () => {
    expect(isProvidersRoute("/settings/providers")).toBe(true);
    expect(isProvidersRoute("/settings/providers/")).toBe(true);
    expect(isProvidersRoute("/settings/providers/extra")).toBe(false);
    expect(isProvidersRoute("/settings")).toBe(false);
  });

  it("matches only the exact projects route", () => {
    expect(isProjectsRoute("/projects")).toBe(true);
    expect(isProjectsRoute("/projects/")).toBe(true);
    expect(isProjectsRoute("/projects/1")).toBe(false);
    expect(isProjectsRoute("/projects/1/unknown")).toBe(false);
  });
});

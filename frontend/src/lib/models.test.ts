import { describe, expect, it } from "vitest";

import { filterModels, sortModels } from "./models";

const models = [
  { id: "provider/model-10", name: "Model 10" },
  { id: "provider/alpha", name: "alpha model" },
  { id: "provider/beta", name: "Beta model" },
  { id: "provider/alpha-copy", name: "Alpha model" },
];

describe("sortModels", () => {
  it("sorts by name without case sensitivity and by id for a tie", () => {
    expect(sortModels(models).map((model) => model.id)).toEqual([
      "provider/alpha",
      "provider/alpha-copy",
      "provider/beta",
      "provider/model-10",
    ]);
  });

  it("does not change the input array", () => {
    const original = [...models];
    sortModels(models);
    expect(models).toEqual(original);
  });
});

describe("filterModels", () => {
  it("matches the name or the id and ignores case and outer spaces", () => {
    expect(filterModels(models, "  ALPHA ").map((model) => model.id)).toEqual([
      "provider/alpha",
      "provider/alpha-copy",
    ]);
    expect(filterModels(models, "model-10").map((model) => model.id)).toEqual([
      "provider/model-10",
    ]);
  });

  it("returns every model when the query is empty", () => {
    expect(filterModels(models, "")).toEqual(models);
    expect(filterModels(models, "   ")).toEqual(models);
  });

  it("returns no model when nothing matches", () => {
    expect(filterModels(models, "missing")).toEqual([]);
  });
});

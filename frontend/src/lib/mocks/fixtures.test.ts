import { describe, expect, it } from "vitest";

import { createInitialState, PROVIDER_MODELS } from "./fixtures";

describe("mock model fixtures", () => {
  it("uses only synthetic demo placeholders, never real model names", () => {
    for (const models of Object.values(PROVIDER_MODELS)) {
      expect(models.length).toBeGreaterThan(0);
      for (const model of models) {
        expect(model.id.startsWith("demo-")).toBe(true);
        expect(model.name.startsWith("Demo ")).toBe(true);
      }
    }
  });

  it("keeps mock projects and runs on model IDs from the demo catalog", () => {
    const state = createInitialState();

    for (const project of state.projects) {
      if (project.judge_key_id === null || project.judge_model === null) {
        continue;
      }
      const key = state.keys.find((item) => item.id === project.judge_key_id);
      expect(key).toBeDefined();
      const models = key ? state.providerModels[key.provider] : [];
      expect(models.some((model) => model.id === project.judge_model)).toBe(true);
    }

    for (const run of state.runs) {
      expect(run.judge_provider).toBeDefined();
      if (!run.judge_provider) {
        continue;
      }
      const models = state.providerModels[run.judge_provider];
      expect(models.some((model) => model.id === run.judge_model)).toBe(true);
    }
  });
});

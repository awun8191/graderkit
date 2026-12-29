import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ModelCombobox } from "./model-combobox";

const warning = "Not in the current list for this key.";
const emptyMessage = "The provider returned no models for this key.";

const baseProps: ComponentProps<typeof ModelCombobox> = {
  models: [],
  value: "",
  onChange: () => undefined,
  groupLabel: "Models",
};

describe("ModelCombobox stale selection warning", () => {
  it("warns when the saved model is missing from an empty loaded list", () => {
    const html = renderToStaticMarkup(
      <ModelCombobox {...baseProps} loaded value="stale-retired-model" />,
    );

    expect(html).toContain(emptyMessage);
    expect(html).toContain(warning);
  });

  it("warns when the saved model is missing from a non-empty loaded list", () => {
    const html = renderToStaticMarkup(
      <ModelCombobox
        {...baseProps}
        loaded
        models={[{ id: "provider/current", name: "Current model" }]}
        value="stale-retired-model"
      />,
    );

    expect(html).toContain(warning);
  });

  it("does not warn while loading or when the saved model is in the list", () => {
    const loadingHtml = renderToStaticMarkup(
      <ModelCombobox {...baseProps} value="stale-retired-model" />,
    );
    expect(loadingHtml).not.toContain(warning);

    const selectedHtml = renderToStaticMarkup(
      <ModelCombobox
        {...baseProps}
        loaded
        models={[{ id: "provider/current", name: "Current model" }]}
        value="provider/current"
      />,
    );
    expect(selectedHtml).not.toContain(warning);
  });
});

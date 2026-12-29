import { describe, expect, it } from "vitest";

import {
  cx,
  defaultMonthYear,
  formatDateTime,
  formatFileSize,
  formatModelLabel,
  formatNumber,
  formatPercent,
  formatScore,
  formatTime,
  isActiveRunStatus,
  labelForJudgmentStatus,
  labelForRunStatus,
  padNumber,
  providerLabel,
} from "./format";

describe("cx", () => {
  it("joins truthy class names", () => {
    expect(cx("a", false, null, undefined, "b")).toBe("a b");
  });
});

describe("providerLabel", () => {
  it("maps known provider slugs", () => {
    expect(providerLabel("openai")).toBe("OpenAI");
    expect(providerLabel("openrouter")).toBe("OpenRouter");
    expect(providerLabel("anthropic")).toBe("Anthropic");
  });

  it("falls back to the slug and handles empty values", () => {
    expect(providerLabel("custom")).toBe("custom");
    expect(providerLabel(null)).toBe("Unknown provider");
    expect(providerLabel(undefined)).toBe("Unknown provider");
  });
});

describe("formatNumber", () => {
  it("formats counts with thousands separators", () => {
    expect(formatNumber(12480)).toBe("12,480");
    expect(formatNumber(128000)).toBe("128,000");
    expect(formatNumber(0)).toBe("0");
  });

  it("shows a dash when the value is missing", () => {
    expect(formatNumber(null)).toBe("-");
    expect(formatNumber(undefined)).toBe("-");
  });
});

describe("formatScore", () => {
  it("shows two decimals on the zero to one scale", () => {
    expect(formatScore(0.75)).toBe("0.75");
    expect(formatScore(0.5)).toBe("0.50");
    expect(formatScore(1)).toBe("1.00");
    expect(formatScore(0)).toBe("0.00");
  });

  it("shows a dash when the score is missing", () => {
    expect(formatScore(null)).toBe("-");
    expect(formatScore(undefined)).toBe("-");
  });
});

describe("formatDateTime and formatTime", () => {
  it("formats local date and time values", () => {
    expect(formatDateTime("2026-12-29T14:05:00")).toBe("29 Dec 2026, 14:05");
    expect(formatDateTime("2026-01-02T09:07:00")).toBe("02 Jan 2026, 09:07");
  });

  it("formats time with seconds", () => {
    expect(formatTime("2026-12-29T14:05:09")).toBe("14:05:09");
    expect(formatTime("2026-12-29T00:00:05")).toBe("00:00:05");
  });

  it("shows a dash for empty and invalid values", () => {
    expect(formatDateTime(null)).toBe("-");
    expect(formatDateTime("")).toBe("-");
    expect(formatDateTime("not-a-date")).toBe("-");
    expect(formatTime(undefined)).toBe("-");
    expect(formatTime("not-a-date")).toBe("-");
  });
});

describe("formatPercent", () => {
  it("rounds to a whole percent", () => {
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(0.5)).toBe("50%");
    expect(formatPercent(0.754)).toBe("75%");
    expect(formatPercent(0.756)).toBe("76%");
    expect(formatPercent(1)).toBe("100%");
  });

  it("shows a dash when the value is missing", () => {
    expect(formatPercent(null)).toBe("-");
    expect(formatPercent(undefined)).toBe("-");
  });
});

describe("formatModelLabel", () => {
  it("prefixes the provider when present", () => {
    expect(formatModelLabel("openai", "gpt-4.1")).toBe("openai / gpt-4.1");
    expect(formatModelLabel("anthropic", "claude")).toBe("anthropic / claude");
  });

  it("shows only the model when the provider is missing", () => {
    expect(formatModelLabel(null, "gpt-4.1")).toBe("gpt-4.1");
    expect(formatModelLabel("", "gpt-4.1")).toBe("gpt-4.1");
  });
});

describe("formatFileSize", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatFileSize(500)).toBe("500 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(10 * 1024 * 1024)).toBe("10.0 MB");
  });
});

describe("padNumber", () => {
  it("pads numbers and strings to the requested length", () => {
    expect(padNumber(4)).toBe("04");
    expect(padNumber("12")).toBe("12");
    expect(padNumber(7, 4)).toBe("0007");
  });
});

describe("status labels", () => {
  it("maps run statuses", () => {
    expect(labelForRunStatus("pending")).toBe("Pending");
    expect(labelForRunStatus("running")).toBe("Running");
    expect(labelForRunStatus("completed")).toBe("Completed");
    expect(labelForRunStatus("failed")).toBe("Failed");
    expect(labelForRunStatus("cancelled")).toBe("Cancelled");
    expect(labelForRunStatus("interrupted")).toBe("Interrupted");
    expect(labelForRunStatus("unknown")).toBe("unknown");
  });

  it("maps judgment statuses", () => {
    expect(labelForJudgmentStatus("pending")).toBe("Pending");
    expect(labelForJudgmentStatus("completed")).toBe("Completed");
    expect(labelForJudgmentStatus("failed")).toBe("Failed");
    expect(labelForJudgmentStatus("skipped")).toBe("Skipped");
    expect(labelForJudgmentStatus("other")).toBe("other");
  });

  it("identifies active run statuses", () => {
    expect(isActiveRunStatus("pending")).toBe(true);
    expect(isActiveRunStatus("running")).toBe(true);
    expect(isActiveRunStatus("completed")).toBe(false);
    expect(isActiveRunStatus("failed")).toBe(false);
    expect(isActiveRunStatus("cancelled")).toBe(false);
    expect(isActiveRunStatus("interrupted")).toBe(false);
  });
});

describe("defaultMonthYear", () => {
  it("matches the date time formatter and handles missing values", () => {
    expect(defaultMonthYear("2026-12-29T14:05:00")).toBe("29 Dec 2026, 14:05");
    expect(defaultMonthYear(null)).toBe("-");
  });
});

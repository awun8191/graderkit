import { describe, expect, it } from "vitest";

import {
  ApiError,
  apiErrorFromResponse,
  describeError,
  describeErrorWithNextStep,
  errorNextStep,
  isNotFound,
  problemMiddleware,
} from "./client";

function problemResponse(status: number, body: unknown, contentType = "application/problem+json") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": contentType },
  });
}

describe("ApiError", () => {
  it("uses defaults when the problem has no title or detail", () => {
    const error = new ApiError({}, 500);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(500);
    expect(error.title).toBe("The request failed");
    expect(error.detail).toBe("The API did not give a reason.");
    expect(error.message).toBe("The API did not give a reason.");
    expect(error.errors).toEqual([]);
  });

  it("keeps the problem fields and maps field errors", () => {
    const error = new ApiError(
      {
        title: "Validation failed",
        status: 422,
        detail: "The request has an invalid field.",
        errors: [
          { field: "label", message: "The label is too long." },
          { field: "api_key" },
        ],
      },
      422,
    );
    expect(error.title).toBe("Validation failed");
    expect(error.detail).toBe("The request has an invalid field.");
    expect(error.errors).toEqual([
      { field: "label", message: "The label is too long." },
      { field: "api_key", message: "This value is not valid." },
    ]);
    expect(error.fieldError("label")).toBe("The label is too long.");
    expect(error.fieldError("api_key")).toBe("This value is not valid.");
    expect(error.fieldError("provider")).toBeUndefined();
  });
});

describe("apiErrorFromResponse", () => {
  it("maps a problem+json body to an ApiError", async () => {
    const response = problemResponse(423, {
      type: "about:blank",
      title: "Vault locked",
      status: 423,
      detail: "Unlock the vault to use stored keys.",
    });
    const error = await apiErrorFromResponse(response);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(423);
    expect(error.title).toBe("Vault locked");
    expect(error.detail).toBe("Unlock the vault to use stored keys.");
  });

  it("parses validation errors from application/json", async () => {
    const response = problemResponse(
      422,
      {
        title: "Validation failed",
        status: 422,
        detail: "The request has an invalid field.",
        errors: [{ field: "passphrase", message: "Use at least 10 characters." }],
      },
      "application/json",
    );
    const error = await apiErrorFromResponse(response);
    expect(error.status).toBe(422);
    expect(error.fieldError("passphrase")).toBe("Use at least 10 characters.");
  });

  it("uses defaults for non-JSON error responses", async () => {
    const response = new Response("<html>Bad gateway</html>", {
      status: 502,
      headers: { "content-type": "text/html" },
    });
    const error = await apiErrorFromResponse(response);
    expect(error.status).toBe(502);
    expect(error.title).toBe("The request failed");
    expect(error.detail).toBe("The API did not give a reason.");
  });

  it("uses defaults for invalid JSON problem bodies", async () => {
    const response = new Response("{not json", {
      status: 400,
      headers: { "content-type": "application/problem+json" },
    });
    const error = await apiErrorFromResponse(response);
    expect(error.status).toBe(400);
    expect(error.detail).toBe("The API did not give a reason.");
  });
});

describe("problemMiddleware", () => {
  it("returns successful responses unchanged", async () => {
    const response = new Response("{}", {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    const result = await problemMiddleware.onResponse!({ response } as never);
    expect(result).toBe(response);
  });

  it("throws an ApiError for an error response", async () => {
    const response = problemResponse(502, {
      title: "Provider error",
      status: 502,
      detail: "The provider returned HTTP 401 for the model list.",
    });
    await expect(problemMiddleware.onResponse!({ response } as never)).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      title: "Provider error",
      detail: "The provider returned HTTP 401 for the model list.",
    });
  });
});

describe("describeError", () => {
  it("returns the problem detail for an ApiError", () => {
    const error = new ApiError({ title: "Vault locked", detail: "Unlock the vault." }, 423);
    expect(describeError(error)).toBe("Unlock the vault.");
  });

  it("returns a connection message for a TypeError", () => {
    expect(describeError(new TypeError("Failed to fetch"))).toBe(
      "The API did not answer. Start the API service and try again.",
    );
  });

  it("returns a generic message for other errors", () => {
    expect(describeError(new Error("Boom"))).toBe(
      "The request failed. Reload the page and try again.",
    );
    expect(describeError("unknown")).toBe("The request failed. Reload the page and try again.");
  });
});

describe("isNotFound", () => {
  it("is true only for an ApiError with status 404", () => {
    expect(isNotFound(new ApiError({ detail: "Missing." }, 404))).toBe(true);
    expect(isNotFound(new ApiError({ detail: "Conflict." }, 409))).toBe(false);
    expect(isNotFound(new Error("Missing."))).toBe(false);
  });
});

describe("errorNextStep", () => {
  it("maps vault and passphrase errors", () => {
    expect(errorNextStep(new ApiError({ title: "Vault locked" }, 423))).toBe(
      "Unlock the vault and try again.",
    );
    expect(errorNextStep(new ApiError({ title: "Invalid passphrase" }, 401))).toBe(
      "Check the passphrase and try again.",
    );
  });

  it("maps not found and conflict errors", () => {
    expect(errorNextStep(new ApiError({ title: "Not found" }, 404))).toBe(
      "Reload the page and check the item still exists.",
    );
    expect(errorNextStep(new ApiError({ title: "Conflict" }, 409))).toBe(
      "Reload the page to see the current state.",
    );
  });

  it("separates a provider error from an unavailable API", () => {
    expect(errorNextStep(new ApiError({ title: "Provider error" }, 502))).toBe(
      "Check the provider key and test it again.",
    );
    expect(errorNextStep(new ApiError({ title: "API unavailable" }, 502))).toBe(
      "Start the API service and try again.",
    );
  });

  it("maps validation and server errors", () => {
    expect(errorNextStep(new ApiError({ title: "Validation failed" }, 422))).toBe(
      "Check the field values and try again.",
    );
    expect(errorNextStep(new ApiError({ title: "Internal server error" }, 500))).toBe(
      "Reload the page and try again.",
    );
  });

  it("falls back to a connection check", () => {
    expect(errorNextStep(new Error("Boom"))).toBe("Check the connection and try again.");
    expect(errorNextStep(new ApiError({ title: "Unexpected" }, 418))).toBe(
      "Check the connection and try again.",
    );
  });
});

describe("describeErrorWithNextStep", () => {
  it("joins the cause and the next step for an ApiError", () => {
    expect(
      describeErrorWithNextStep(
        new ApiError(
          { title: "Vault locked", detail: "Unlock the vault to use stored keys." },
          423,
        ),
      ),
    ).toBe("Unlock the vault to use stored keys. Unlock the vault and try again.");
  });

  it("returns the cause only for a non-API error", () => {
    expect(describeErrorWithNextStep(new TypeError("Failed to fetch"))).toBe(
      "The API did not answer. Start the API service and try again.",
    );
  });
});

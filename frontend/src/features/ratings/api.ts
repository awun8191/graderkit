import { api, type Rating } from "@/lib/api/client";

export type RatingCreateInput = {
  score?: number | null;
  label?: string | null;
  note?: string | null;
  rater?: string;
};

export async function listRatings(caseId: number): Promise<Rating[]> {
  const { data } = await api.GET("/api/v1/cases/{case_id}/ratings", {
    params: { path: { case_id: caseId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function createRating(
  caseId: number,
  input: RatingCreateInput,
): Promise<Rating> {
  const { data } = await api.POST("/api/v1/cases/{case_id}/ratings", {
    params: { path: { case_id: caseId } },
    body: { ...input, rater: input.rater ?? "local" },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteRating(ratingId: number): Promise<void> {
  await api.DELETE("/api/v1/ratings/{rating_id}", {
    params: { path: { rating_id: ratingId } },
  });
}

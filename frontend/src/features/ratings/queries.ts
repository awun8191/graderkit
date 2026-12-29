"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/ui/toast";
import { describeError } from "@/lib/api/client";
import type { Rating } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";

import { createRating, deleteRating, listRatings, type RatingCreateInput } from "./api";

export function useRatings(
  caseId: number | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.ratings(caseId ?? 0),
    queryFn: () => listRatings(caseId as number),
    enabled: Boolean(caseId) && (options?.enabled ?? true),
    // Keep a recorded failure available to new observers instead of
    // refetching on every mount. The Retry buttons still call refetch.
    retryOnMount: false,
  });
}

function useInvalidateRatingViews() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["judgments"] });
    void queryClient.invalidateQueries({ queryKey: ["run"] });
  };
}

export function useCreateRating(caseId: number) {
  const queryClient = useQueryClient();
  const invalidateViews = useInvalidateRatingViews();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (input: RatingCreateInput) => createRating(caseId, input),
    onMutate: async (input) => {
      const key = queryKeys.ratings(caseId);
      const state = queryClient.getQueryState(key);
      // Only show an optimistic rating when the list has already loaded once.
      // If the ratings route is missing or failing, writing an optimistic
      // array would turn the shared probe into a success and start a request
      // for every visible row after a failed save.
      if (state?.status !== "success") {
        return { previous: undefined };
      }
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Rating[]>(key) ?? [];
      const optimistic: Rating = {
        id: -Date.now(),
        case_id: caseId,
        rater: input.rater ?? "local",
        score: input.score ?? null,
        label: input.label ?? null,
        note: input.note ?? null,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<Rating[]>(key, [optimistic, ...previous]);
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(queryKeys.ratings(caseId), context.previous);
      }
      toast({
        title: "The rating was not saved.",
        description: describeError(error),
        tone: "danger",
      });
    },
    onSuccess: () => {
      toast({ title: "Rating saved.", tone: "success" });
    },
    onSettled: (_data, error) => {
      if (!error) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.ratings(caseId) });
      }
      invalidateViews();
    },
  });
}

export function useDeleteRating(caseId: number) {
  const queryClient = useQueryClient();
  const invalidateViews = useInvalidateRatingViews();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (ratingId: number) => deleteRating(ratingId),
    onMutate: async (ratingId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.ratings(caseId) });
      const previous = queryClient.getQueryData<Rating[]>(queryKeys.ratings(caseId));
      queryClient.setQueryData<Rating[]>(queryKeys.ratings(caseId), (current) =>
        current ? current.filter((item) => item.id !== ratingId) : current,
      );
      return { previous };
    },
    onError: (error, _ratingId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.ratings(caseId), context.previous);
      }
      toast({
        title: "The rating was not deleted.",
        description: describeError(error),
        tone: "danger",
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ratings(caseId) });
      invalidateViews();
    },
  });
}

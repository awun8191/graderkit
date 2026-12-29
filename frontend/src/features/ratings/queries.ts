"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/ui/toast";
import { describeError } from "@/lib/api/client";
import type { Rating } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";

import { createRating, deleteRating, listRatings, type RatingCreateInput } from "./api";

export function useRatings(caseId: number | null) {
  return useQuery({
    queryKey: queryKeys.ratings(caseId ?? 0),
    queryFn: () => listRatings(caseId as number),
    enabled: Boolean(caseId),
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
      await queryClient.cancelQueries({ queryKey: queryKeys.ratings(caseId) });
      const previous = queryClient.getQueryData<Rating[]>(queryKeys.ratings(caseId));
      const optimistic: Rating = {
        id: -Date.now(),
        case_id: caseId,
        rater: input.rater ?? "local",
        score: input.score ?? null,
        label: input.label ?? null,
        note: input.note ?? null,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<Rating[]>(queryKeys.ratings(caseId), (current) => [
        optimistic,
        ...(current ?? []),
      ]);
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.ratings(caseId), context.previous);
      } else {
        void queryClient.invalidateQueries({ queryKey: queryKeys.ratings(caseId) });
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
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ratings(caseId) });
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

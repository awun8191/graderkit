"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";

import {
  createEvaluator,
  deleteEvaluator,
  getEvaluator,
  listEvaluators,
  updateEvaluator,
  type EvaluatorCreateInput,
  type EvaluatorUpdateInput,
} from "./api";

export function useEvaluators(projectId: number) {
  return useQuery({
    queryKey: queryKeys.evaluators(projectId),
    queryFn: () => listEvaluators(projectId),
    enabled: Number.isInteger(projectId) && projectId > 0,
  });
}

export function useEvaluator(projectId: number, evaluatorId: number) {
  return useQuery({
    queryKey: queryKeys.evaluator(projectId, evaluatorId),
    queryFn: () => getEvaluator(projectId, evaluatorId),
    enabled:
      Number.isInteger(projectId) &&
      projectId > 0 &&
      Number.isInteger(evaluatorId) &&
      evaluatorId > 0,
  });
}

export function useCreateEvaluator(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EvaluatorCreateInput) => createEvaluator(projectId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.evaluators(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
  });
}

export function useUpdateEvaluator(projectId: number, evaluatorId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EvaluatorUpdateInput) =>
      updateEvaluator(projectId, evaluatorId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.evaluator(projectId, evaluatorId), data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.evaluators(projectId) });
    },
  });
}

export function useDeleteEvaluator(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (evaluatorId: number) => deleteEvaluator(projectId, evaluatorId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.evaluators(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.project(projectId) });
    },
  });
}

"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type { JudgmentListParams } from "@/lib/api/client";
import { isActiveRunStatus } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

import {
  cancelRun,
  createRun,
  deleteRun,
  getRun,
  listJudgments,
  listRuns,
  resumeRun,
  type RunCreateInput,
} from "./api";

export function useRuns(projectId: number) {
  return useQuery({
    queryKey: queryKeys.runs(projectId),
    queryFn: () => listRuns(projectId),
    enabled: Number.isInteger(projectId) && projectId > 0,
  });
}

export function useRun(runId: number) {
  return useQuery({
    queryKey: queryKeys.run(runId),
    queryFn: () => getRun(runId),
    enabled: Number.isInteger(runId) && runId > 0,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && isActiveRunStatus(data.status) ? 1500 : false;
    },
  });
}

export function useJudgments(
  runId: number,
  params: JudgmentListParams,
  active: boolean,
) {
  return useQuery({
    queryKey: queryKeys.judgments(runId, params),
    queryFn: () => listJudgments(runId, params),
    enabled: Number.isInteger(runId) && runId > 0,
    placeholderData: keepPreviousData,
    refetchInterval: active ? 1500 : false,
  });
}

export function useCreateRun(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RunCreateInput) => createRun(projectId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.runs(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

export function useCancelRun(projectId: number, runId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelRun(runId),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.run(runId), data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.runs(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.judgments(runId, {}) });
      void queryClient.invalidateQueries({ queryKey: ["judgments", runId] });
    },
  });
}

export function useResumeRun(projectId: number, runId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => resumeRun(runId),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.run(runId), data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.runs(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["judgments", runId] });
    },
  });
}

export function useDeleteRun(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (runId: number) => deleteRun(runId),
    onSuccess: (_data, runId) => {
      queryClient.removeQueries({ queryKey: queryKeys.run(runId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.runs(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

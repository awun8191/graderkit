"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type { Case, CaseListParams } from "@/lib/api/client";
import { describeError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@/components/ui/toast";

import {
  createDataset,
  deleteCase,
  deleteDataset,
  getCase,
  importCsv,
  listCases,
  listDatasets,
  previewCsv,
  updateCase,
  type CaseUpdateInput,
  type ImportInput,
} from "./api";

export function useDatasets(projectId: number) {
  return useQuery({
    queryKey: queryKeys.datasets(projectId),
    queryFn: () => listDatasets(projectId),
    enabled: Number.isInteger(projectId) && projectId > 0,
  });
}

export function useCreateDataset(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createDataset(projectId, name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.datasets(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

export function useDeleteDataset(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datasetId: number) => deleteDataset(datasetId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.datasets(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["cases", projectId] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

export function useCases(
  projectId: number,
  params: CaseListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: queryKeys.cases(projectId, params),
    queryFn: () => listCases(projectId, params),
    enabled: (options?.enabled ?? true) && Number.isInteger(projectId) && projectId > 0,
    placeholderData: keepPreviousData,
  });
}

export function useCase(caseId: number | null) {
  return useQuery({
    queryKey: queryKeys.case(caseId ?? 0),
    queryFn: () => getCase(caseId as number),
    enabled: Boolean(caseId),
  });
}

export function usePreviewCsv() {
  return useMutation({
    mutationFn: (file: File) => previewCsv(file),
  });
}

export function useImportCsv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ImportInput) => importCsv(input),
    onSuccess: (result) => {
      const dataset = queryClient
        .getQueriesData<{ items: Array<{ id: number; project_id: number }> }>({
          queryKey: ["datasets"],
        })
        .flatMap(([, value]) => value?.items ?? [])
        .find((item) => item.id === result.dataset_id);
      if (dataset) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.datasets(dataset.project_id),
        });
        void queryClient.invalidateQueries({ queryKey: ["cases", dataset.project_id] });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

export function useUpdateCase(caseId: number, projectId: number) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (input: CaseUpdateInput) => updateCase(caseId, input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.case(caseId) });
      const previous = queryClient.getQueryData<Case>(queryKeys.case(caseId));
      if (previous) {
        queryClient.setQueryData<Case>(queryKeys.case(caseId), {
          ...previous,
          ...input,
        });
      }
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.case(caseId), context.previous);
      }
      toast({
        title: "The case was not saved.",
        description: describeError(error),
        tone: "danger",
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.case(caseId), data);
      toast({ title: "Case saved.", tone: "success" });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["cases", projectId] });
    },
  });
}

export function useDeleteCase(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (caseId: number) => deleteCase(caseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["cases", projectId] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.datasets(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects });
    },
  });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ApiKey, ProviderSlug } from "@/lib/api/client";
import { sortModels } from "@/lib/models";
import { queryKeys } from "@/lib/query-keys";

import { createKey, deleteKey, listKeyModels, listKeys, listProviders, testKey } from "./api";

export function useProviders() {
  return useQuery({
    queryKey: queryKeys.providers,
    queryFn: listProviders,
    staleTime: 5 * 60_000,
  });
}

export function useKeys() {
  return useQuery({
    queryKey: queryKeys.keys,
    queryFn: listKeys,
  });
}

export function useKeyModels(keyId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.keyModels(keyId ?? 0),
    queryFn: () => listKeyModels(keyId as number),
    enabled: enabled && Boolean(keyId),
    select: sortModels,
  });
}

export function useRefreshKeyModels() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: number) => listKeyModels(keyId, { refresh: true }),
    onSuccess: (models, keyId) => {
      queryClient.setQueryData(queryKeys.keyModels(keyId), models);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.keyModels(keyId),
        exact: true,
      });
    },
  });
}

export function useCreateKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { provider: ProviderSlug; label: string; api_key: string }) =>
      createKey(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.keys, exact: true });
    },
  });
}

export function useDeleteKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: number) => deleteKey(keyId),
    onMutate: async (keyId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.keys });
      const previous = queryClient.getQueryData<ApiKey[]>(queryKeys.keys);
      queryClient.setQueryData<ApiKey[]>(queryKeys.keys, (current) =>
        current ? current.filter((item) => item.id !== keyId) : current,
      );
      return { previous };
    },
    onError: (_error, _keyId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.keys, context.previous);
      }
    },
    onSuccess: (_data, keyId) => {
      queryClient.removeQueries({ queryKey: queryKeys.keyModels(keyId) });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.keys, exact: true });
    },
  });
}

export function useTestKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: number) => testKey(keyId),
    onSuccess: (_result, keyId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.keys, exact: true });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.keyModels(keyId),
        exact: true,
      });
    },
  });
}

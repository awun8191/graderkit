"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";

import { getVaultStatus, lockVault, setupVault, unlockVault } from "./api";

export function useVaultStatus() {
  return useQuery({
    queryKey: queryKeys.vault,
    queryFn: getVaultStatus,
    staleTime: 30_000,
  });
}

function useVaultInvalidation() {
  const queryClient = useQueryClient();
  return (refetchKeyQueries: boolean) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.vault });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.keys,
      refetchType: refetchKeyQueries ? "active" : "none",
    });
  };
}

export function useSetupVault() {
  const invalidate = useVaultInvalidation();
  return useMutation({
    mutationFn: setupVault,
    onSuccess: () => invalidate(true),
  });
}

export function useUnlockVault() {
  const invalidate = useVaultInvalidation();
  return useMutation({
    mutationFn: unlockVault,
    onSuccess: () => invalidate(true),
  });
}

export function useLockVault() {
  const invalidate = useVaultInvalidation();
  return useMutation({
    mutationFn: lockVault,
    onSuccess: () => invalidate(false),
  });
}

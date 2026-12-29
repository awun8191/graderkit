"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useState, type ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { VaultProvider } from "@/features/vault/vault-context";
import { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";

function createQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status < 500) {
            return false;
          }
          return failureCount < 1;
        },
      },
    },
  });
  const handleError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 423) {
      void client.invalidateQueries({ queryKey: queryKeys.vault });
    }
  };
  client.getQueryCache().config.onError = handleError;
  client.getMutationCache().config.onError = handleError;
  return client;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);

  return (
    <QueryClientProvider client={client}>
      <NuqsAdapter>
        <ToastProvider>
          <VaultProvider>{children}</VaultProvider>
        </ToastProvider>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}

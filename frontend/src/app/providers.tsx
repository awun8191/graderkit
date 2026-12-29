"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useState, type ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { VaultProvider } from "@/features/vault/vault-context";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );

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

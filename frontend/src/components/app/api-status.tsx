"use client";

import { useQuery } from "@tanstack/react-query";

type Health = {
  status: string;
  version: string;
};

async function getHealth(): Promise<Health> {
  const response = await fetch("/api/v1/health");
  if (!response.ok) {
    throw new Error(`API returned ${response.status}`);
  }
  return (await response.json()) as Health;
}

export function ApiStatus() {
  const { data, isError } = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    retry: false,
    refetchInterval: 30_000,
  });

  const ok = data?.status === "ok" && !isError;

  return (
    <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
      <span
        aria-hidden="true"
        className={`inline-block size-2 ${ok ? "bg-success" : isError ? "bg-danger" : "bg-muted"}`}
      />
      {isError ? "API / OFFLINE" : data ? `API / OK / V${data.version}` : "API / CHECKING"}
    </p>
  );
}

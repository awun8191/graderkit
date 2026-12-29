import { api, type VaultStatus } from "@/lib/api/client";

export async function getVaultStatus(): Promise<VaultStatus> {
  const { data } = await api.GET("/api/v1/vault/status");
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function setupVault(passphrase: string): Promise<VaultStatus> {
  const { data } = await api.POST("/api/v1/vault/setup", {
    body: { passphrase },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function unlockVault(passphrase: string): Promise<VaultStatus> {
  const { data } = await api.POST("/api/v1/vault/unlock", {
    body: { passphrase },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function lockVault(): Promise<VaultStatus> {
  const { data } = await api.POST("/api/v1/vault/lock");
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

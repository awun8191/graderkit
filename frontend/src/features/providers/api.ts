import {
  api,
  type ApiKey,
  type KeyTestResult,
  type Provider,
  type ProviderModel,
  type ProviderSlug,
} from "@/lib/api/client";

export async function listProviders(): Promise<Provider[]> {
  const { data } = await api.GET("/api/v1/providers");
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function listKeys(): Promise<ApiKey[]> {
  const { data } = await api.GET("/api/v1/keys");
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

export async function createKey(input: {
  provider: ProviderSlug;
  label: string;
  api_key: string;
}): Promise<ApiKey> {
  const { data } = await api.POST("/api/v1/keys", { body: input });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function deleteKey(keyId: number): Promise<void> {
  await api.DELETE("/api/v1/keys/{key_id}", {
    params: { path: { key_id: keyId } },
  });
}

export async function testKey(keyId: number): Promise<KeyTestResult> {
  const { data } = await api.POST("/api/v1/keys/{key_id}/test", {
    params: { path: { key_id: keyId } },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data;
}

export async function listKeyModels(
  keyId: number,
  options: { refresh?: boolean } = {},
): Promise<ProviderModel[]> {
  const { data } = await api.GET("/api/v1/keys/{key_id}/models", {
    params: {
      path: { key_id: keyId },
      query: { refresh: options.refresh ?? false },
    },
  });
  if (!data) {
    throw new Error("The API returned an empty response.");
  }
  return data.items;
}

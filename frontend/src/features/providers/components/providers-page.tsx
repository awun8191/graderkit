"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { PageHeader, PageLoading } from "@/components/app/page-header";
import { TopbarAction } from "@/components/app/topbar-action";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  Field,
  FormError,
  Input,
  Select,
  describedBy,
} from "@/components/ui/form-controls";
import { KeyIcon, LockIcon, MoreHorizontalIcon, PlusIcon } from "@/components/ui/icons";
import { SearchInput } from "@/components/ui/search-input";
import { DataTable, type DataTableColumn } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeError,
  describeErrorWithNextStep,
  errorNextStep,
} from "@/lib/api/client";
import type { ApiKey, KeyTestResult, ProviderModel } from "@/lib/api/client";
import { formatDateTime, formatNumber, providerLabel } from "@/lib/format";
import { filterModels } from "@/lib/models";

import { useVault } from "@/features/vault/vault-context";

import {
  useCreateKey,
  useDeleteKey,
  useKeyModels,
  useKeys,
  useProviders,
  useRefreshKeyModels,
  useTestKey,
} from "../queries";
import { apiKeyFormSchema, type ApiKeyFormValues } from "../schemas";

function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "-";
  }
  return `$${value.toFixed(2)}`;
}

function LastTestCell({
  keyItem,
  result,
}: {
  keyItem: ApiKey;
  result?: KeyTestResult;
}) {
  if (result) {
    if (result.ok) {
      return (
        <span className="gk-tabular inline-block text-[12.5px] font-semibold leading-[1.45] text-success">
          Passed · {result.model_count} models · {result.latency_ms} ms
        </span>
      );
    }
    return (
      <span className="inline-block max-w-[280px] text-[12.5px] leading-[1.45] text-danger">
        {result.error ?? "The key test failed. Check the key and test it again."}
      </span>
    );
  }
  if (!keyItem.last_tested_at) {
    return <span className="text-[12.5px] font-medium text-muted">Not tested</span>;
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span className="gk-tabular text-[12px] leading-[1.4] text-muted">
        {formatDateTime(keyItem.last_tested_at)}
      </span>
      {keyItem.last_test_ok ? (
        <span className="text-[12.5px] font-semibold text-success">Passed</span>
      ) : (
        <span className="text-[12.5px] leading-[1.4] text-danger">
          {keyItem.last_error ?? "The test failed."}
        </span>
      )}
    </span>
  );
}

function AddKeyDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const providers = useProviders();
  const createKey = useCreateKey();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeyFormSchema),
    defaultValues: { provider: "anthropic", label: "", api_key: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const created = await createKey.mutateAsync(values);
      toast({
        title: "Key saved.",
        description: `The hint is ${created.hint}. GraderKit never shows the key value.`,
        tone: "success",
      });
      reset();
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.errors.length > 0) {
        let mapped = false;
        for (const item of error.errors) {
          if (
            item.field === "provider" ||
            item.field === "label" ||
            item.field === "api_key"
          ) {
            setError(item.field, { message: item.message });
            mapped = true;
          }
        }
        if (mapped) {
          return;
        }
      }
      setServerError(describeErrorWithNextStep(error));
    }
  });

  return (
    <Dialog
      open={open}
      onClose={() => {
        reset();
        setServerError(null);
        onClose();
      }}
      title="Add key"
      description="Store one provider key in the encrypted vault."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Field id="key-provider" label="Provider" error={errors.provider?.message}>
          <Select
            id="key-provider"
            invalid={Boolean(errors.provider)}
            disabled={providers.isLoading}
            {...describedBy("key-provider", undefined, errors.provider?.message)}
            {...register("provider")}
          >
            {providers.data?.map((provider) => (
              <option key={provider.slug} value={provider.slug}>
                {provider.name}
              </option>
            ))}
            {!providers.data ? <option value="anthropic">Anthropic</option> : null}
          </Select>
        </Field>
        <Field
          id="key-label"
          label="Label"
          helper="Use a short name that helps you pick the key in a run."
          error={errors.label?.message}
        >
          <Input
            id="key-label"
            autoComplete="off"
            invalid={Boolean(errors.label)}
            {...describedBy(
              "key-label",
              "Use a short name that helps you pick the key in a run.",
              errors.label?.message,
            )}
            {...register("label")}
          />
        </Field>
        <Field
          id="key-value"
          label="API key"
          helper="GraderKit encrypts the key before it saves it. The key value never returns from the API."
          error={errors.api_key?.message}
        >
          <Input
            id="key-value"
            type="password"
            autoComplete="off"
            invalid={Boolean(errors.api_key)}
            {...describedBy(
              "key-value",
              "GraderKit encrypts the key before it saves it. The key value never returns from the API.",
              errors.api_key?.message,
            )}
            {...register("api_key")}
          />
        </Field>
        {serverError ? <FormError>{serverError}</FormError> : null}
        <div className="mt-1 flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="primary" pending={createKey.isPending}>
            Save key
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              reset();
              setServerError(null);
              onClose();
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ModelBrowser({ unlocked }: { unlocked: boolean }) {
  const { toast } = useToast();
  const keysQuery = useKeys();
  const refreshModels = useRefreshKeyModels();
  const keys = keysQuery.data ?? [];
  const [selectedKeyId, setSelectedKeyId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const activeKeyId =
    selectedKeyId && keys.some((keyItem) => keyItem.id === selectedKeyId)
      ? selectedKeyId
      : (keys[0]?.id ?? null);
  const activeKey = keys.find((keyItem) => keyItem.id === activeKeyId) ?? null;
  const modelsQuery = useKeyModels(activeKeyId, unlocked && keysQuery.isSuccess);
  const refreshing =
    refreshModels.isPending && refreshModels.variables === activeKeyId;

  const filtered = useMemo(
    () => filterModels(modelsQuery.data ?? [], query),
    [modelsQuery.data, query],
  );

  function handleRefresh() {
    if (!activeKeyId || !activeKey) {
      return;
    }
    refreshModels.mutate(activeKeyId, {
      onSuccess: (items) => {
        toast({
          title: "Model list refreshed.",
          description: `${items.length} models returned for ${providerLabel(activeKey.provider)} / ${activeKey.label}.`,
          tone: "success",
        });
      },
      onError: (error) => {
        toast({
          title: "The model list did not refresh.",
          description: describeErrorWithNextStep(error),
          tone: "danger",
        });
      },
    });
  }

  const columns: DataTableColumn<ProviderModel>[] = [
    {
      id: "model",
      header: "Model",
      cell: (model) => (
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-[1.4] text-ink">
            {model.name}
          </p>
          <p className="gk-tabular truncate font-mono text-[11.5px] leading-[1.45] text-muted">
            {model.id}
          </p>
        </div>
      ),
    },
    {
      id: "context",
      header: "Context",
      align: "right",
      cell: (model) => (
        <span className="gk-tabular text-[12.5px] font-medium text-ink-soft">
          {model.context_window ? formatNumber(model.context_window) : "-"}
        </span>
      ),
    },
    {
      id: "input",
      header: "Input / 1M",
      align: "right",
      cell: (model) => (
        <span className="gk-tabular text-[12.5px] font-medium text-ink-soft">
          {formatPrice(model.input_price)}
        </span>
      ),
    },
    {
      id: "output",
      header: "Output / 1M",
      align: "right",
      cell: (model) => (
        <span className="gk-tabular text-[12.5px] font-medium text-ink-soft">
          {formatPrice(model.output_price)}
        </span>
      ),
    },
  ];

  return (
    <div className="min-w-0">
      {keysQuery.isError ? (
        <ErrorState
          message={describeError(keysQuery.error)}
          nextStep={errorNextStep(keysQuery.error)}
          onRetry={() => void keysQuery.refetch()}
        />
      ) : keysQuery.isLoading ? (
        <div className="gk-shimmer h-36 rounded-[16px]" aria-hidden="true" />
      ) : keys.length === 0 ? (
        <EmptyState
          kicker="No keys yet"
          message="Add a provider key to read the models that it offers."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 pb-4 lg:flex-row lg:items-end lg:justify-between">
            <Field id="browser-key" label="Stored key" className="w-full sm:max-w-[280px]">
              <Select
                id="browser-key"
                value={activeKeyId ?? ""}
                onChange={(event) => {
                  setSelectedKeyId(Number(event.target.value));
                  setQuery("");
                }}
              >
                {keys.map((keyItem) => (
                  <option key={keyItem.id} value={keyItem.id}>
                    {providerLabel(keyItem.provider)} / {keyItem.label}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
              <SearchInput
                id="browser-search"
                value={query}
                onChange={setQuery}
                placeholder="Search models"
                className="w-full sm:w-[260px]"
              />
              <Button
                variant="secondary"
                onClick={handleRefresh}
                pending={refreshing}
                disabled={!activeKey || !unlocked || modelsQuery.isLoading}
                aria-label={
                  activeKey
                    ? `Refresh models for ${activeKey.label}`
                    : "Refresh models"
                }
              >
                Refresh
              </Button>
            </div>
          </div>
          {activeKey ? (
            <p className="pb-3 text-[12.5px] leading-[1.4] text-muted">
              {providerLabel(activeKey.provider)} live catalog
              {modelsQuery.data
                ? ` · ${formatNumber(modelsQuery.data.length)} models`
                : ""}
            </p>
          ) : null}
          <DataTable
            embedded
            data={filtered}
            columns={columns}
            rowId={(model) => model.id}
            caption="Models from the selected provider key"
            total={filtered.length}
            page={1}
            limit={Math.max(100, filtered.length)}
            pages={1}
            onPageChange={() => undefined}
            onLimitChange={() => undefined}
            loading={modelsQuery.isLoading}
            error={
              modelsQuery.isError
                ? {
                    message: describeError(modelsQuery.error),
                    nextStep: errorNextStep(modelsQuery.error),
                  }
                : null
            }
            onRetry={handleRefresh}
            hidePagination
            empty={
              <EmptyState
                kicker="No models"
                message={
                  modelsQuery.data && modelsQuery.data.length > 0
                    ? "No model matches this search."
                    : "The provider returned no models for this key."
                }
              />
            }
          />
        </>
      )}
    </div>
  );
}

export function ProvidersPage() {
  const vault = useVault();
  const keysQuery = useKeys();
  const deleteKeyMutation = useDeleteKey();
  const testKeyMutation = useTestKey();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [keyToDelete, setKeyToDelete] = useState<ApiKey | null>(null);
  const [testResults, setTestResults] = useState<Record<number, KeyTestResult>>({});

  const unlocked =
    vault.status?.initialized === true && vault.status.unlocked === true;
  const initialized = vault.status?.initialized === true;

  function runTest(keyItem: ApiKey) {
    testKeyMutation.mutate(keyItem.id, {
      onSuccess: (result) => {
        setTestResults((current) => ({ ...current, [keyItem.id]: result }));
        if (!result.ok) {
          toast({
            title: "The key test failed.",
            description: result.error ?? "Check the key and test it again.",
            tone: "danger",
          });
        }
      },
      onError: (error) => {
        toast({
          title: "The key test failed.",
          description: describeErrorWithNextStep(error),
          tone: "danger",
        });
      },
    });
  }

  function confirmDelete() {
    if (!keyToDelete) {
      return;
    }
    const target = keyToDelete;
    deleteKeyMutation.mutate(target.id, {
      onSuccess: () => {
        toast({ title: "Key deleted." });
        setKeyToDelete(null);
      },
      onError: (error) => {
        toast({
          title: "The key was not deleted.",
          description: describeErrorWithNextStep(error),
          tone: "danger",
        });
        setKeyToDelete(null);
      },
    });
  }

  const keyColumns: DataTableColumn<ApiKey>[] = [
    {
      id: "provider",
      header: "Provider",
      cell: (keyItem) => (
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold leading-[1.4] text-ink">
            {providerLabel(keyItem.provider)}
          </p>
          <p className="text-[12px] leading-[1.35] text-muted">{keyItem.provider}</p>
        </div>
      ),
    },
    {
      id: "label",
      header: "Label",
      cell: (keyItem) => (
        <span className="text-[13.5px] font-medium text-ink">{keyItem.label}</span>
      ),
    },
    {
      id: "hint",
      header: "Key hint",
      cell: (keyItem) => (
        <span className="gk-tabular inline-flex items-center gap-0.5 rounded-[8px] bg-plate px-2 py-1 font-mono text-[12px] text-ink-soft">
          <span aria-hidden="true" className="text-muted">
            ••••
          </span>
          <span>{keyItem.hint}</span>
        </span>
      ),
    },
    {
      id: "last-test",
      header: "Last test",
      cell: (keyItem) => (
        <LastTestCell keyItem={keyItem} result={testResults[keyItem.id]} />
      ),
    },
    {
      id: "actions",
      header: "Actions",
      headerHidden: true,
      align: "right",
      mobile: true,
      cell: (keyItem) => (
        <div className="flex justify-end">
          <DropdownMenu
            label={`Actions for ${keyItem.label}`}
            trigger={<MoreHorizontalIcon size={16} />}
            items={[
              {
                id: "test",
                label: "Test",
                disabled: testKeyMutation.isPending,
                onSelect: () => runTest(keyItem),
              },
              {
                id: "delete",
                label: "Delete",
                danger: true,
                onSelect: () => setKeyToDelete(keyItem),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const actionButton = !initialized ? (
    <Button variant="primary" onClick={vault.openSetup}>
      Set up vault
    </Button>
  ) : !unlocked ? (
    <Button variant="primary" onClick={vault.openUnlock}>
      Unlock
    </Button>
  ) : (
    <Button variant="primary" onClick={() => setAddOpen(true)}>
      <PlusIcon size={15} />
      Add key
    </Button>
  );

  if (vault.isLoading) {
    return <PageLoading />;
  }

  if (vault.isError) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Workspace" title="Providers" />
        <ErrorState
          message="The vault status did not load."
          nextStep="Check the API service and try again."
          onRetry={vault.refetch}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <TopbarAction>{actionButton}</TopbarAction>
      <PageHeader
        kicker="Workspace"
        title="Providers"
        description="Store provider keys in the encrypted vault and browse the live models each key offers."
        actions={actionButton}
      />

      {!unlocked ? (
        <section className="gk-panel flex flex-col gap-5 p-6 sm:flex-row sm:p-8">
          <span
            aria-hidden="true"
            className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-shell text-mark"
          >
            <LockIcon size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[23px] font-bold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[26px]">
              {initialized
                ? "The vault is locked."
                : "The vault is not set up yet."}
            </h2>
            <p className="mt-2 max-w-[58ch] text-[14px] leading-[1.55] text-muted">
              {initialized
                ? "Enter your passphrase once to load the stored provider keys, test them and read their live model lists."
                : "Choose a passphrase to protect your provider keys. GraderKit encrypts them with AES-256-GCM before they reach the database."}
            </p>
            <ul className="mt-5 grid gap-2.5 text-[13.5px] leading-[1.45] text-ink-soft sm:grid-cols-2">
              {[
                "Add and test provider keys",
                "Browse live model lists and refresh them",
                "Pick a default judge model for projects",
                "Lock the vault again at any time",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <KeyIcon size={15} className="shrink-0 text-mark-ink" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button
                variant="primary"
                onClick={initialized ? vault.openUnlock : vault.openSetup}
              >
                {initialized ? "Unlock the vault" : "Set up the vault"}
              </Button>
              <Link href="/projects" className={buttonClasses({ variant: "secondary" })}>
                Back to projects
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="gk-panel overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-3 p-5 pb-4 sm:px-6 sm:pt-6">
              <div>
                <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
                  API keys
                </h2>
                <p className="mt-1 max-w-[60ch] text-[13px] leading-[1.5] text-muted">
                  GraderKit stores keys as ciphertext. Only the last characters come
                  back to the browser.
                </p>
              </div>
              {keysQuery.data ? (
                <span className="gk-tabular rounded-[9px] bg-mark-soft px-2.5 py-1 text-[12px] font-semibold text-mark-ink">
                  {keysQuery.data.length}{" "}
                  {keysQuery.data.length === 1 ? "key" : "keys"} stored
                </span>
              ) : null}
            </div>
            <DataTable
              embedded
              data={keysQuery.data ?? []}
              columns={keyColumns}
              rowId={(keyItem) => String(keyItem.id)}
              caption="Stored provider API keys"
              total={keysQuery.data?.length ?? 0}
              page={1}
              limit={Math.max(100, keysQuery.data?.length ?? 0)}
              pages={1}
              onPageChange={() => undefined}
              onLimitChange={() => undefined}
              loading={keysQuery.isLoading}
              error={
                keysQuery.isError
                  ? {
                      message: describeError(keysQuery.error),
                      nextStep: errorNextStep(keysQuery.error),
                    }
                  : null
              }
              onRetry={() => void keysQuery.refetch()}
              hidePagination
              itemLabel="keys"
              mobilePrimaryColumnId="label"
              empty={
                <EmptyState
                  kicker="No keys yet"
                  message="Add a provider key to start a judge run."
                  action={
                    <Button variant="primary" onClick={() => setAddOpen(true)}>
                      Add key
                    </Button>
                  }
                />
              }
            />
          </section>

          <section className="gk-panel overflow-hidden">
            <div className="p-5 pb-0 sm:px-6 sm:pt-6">
              <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em] text-ink">
                Model browser
              </h2>
              <p className="mt-1 max-w-[64ch] text-[13px] leading-[1.5] text-muted">
                Read the model list for a stored key. The list is the same data the
                judge model picker uses.
              </p>
              <div className="mt-4">
                <ModelBrowser unlocked={unlocked} />
              </div>
            </div>
          </section>
        </>
      )}

      <AddKeyDialog open={addOpen} onClose={() => setAddOpen(false)} />

      <Dialog
        open={keyToDelete !== null}
        onClose={() => setKeyToDelete(null)}
        title="Delete key"
        description={
          keyToDelete
            ? `Delete ${keyToDelete.label}? Projects that use this key need a new judge key.`
            : undefined
        }
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="danger"
            pending={deleteKeyMutation.isPending}
            onClick={confirmDelete}
          >
            Delete key
          </Button>
          <Button variant="secondary" onClick={() => setKeyToDelete(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

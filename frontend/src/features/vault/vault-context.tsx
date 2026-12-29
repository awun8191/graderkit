"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, describedBy } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";
import {
  ApiError,
  describeErrorWithNextStep,
  type VaultStatus,
} from "@/lib/api/client";

import { useLockVault, useSetupVault, useUnlockVault, useVaultStatus } from "./queries";
import {
  passphraseStrength,
  passphraseSchema,
  setupVaultSchema,
  type PassphraseValues,
  type SetupVaultValues,
} from "./schemas";

type VaultContextValue = {
  status: VaultStatus | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  openSetup: () => void;
  openUnlock: () => void;
  lock: () => void;
  isLocking: boolean;
};

const VaultContext = createContext<VaultContextValue | null>(null);

export function useVault(): VaultContextValue {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used inside VaultProvider");
  }
  return context;
}

function StrengthBar({ value }: { value: string }) {
  const strength = passphraseStrength(value);
  const filled = strength.level;
  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={`h-1.5 flex-1 rounded-[3px] ${step <= filled ? "bg-accent" : "bg-hairline"}`}
          />
        ))}
      </div>
      <p className="text-[12px] font-medium leading-[1.4] text-muted">
        Passphrase strength: {strength.label}
      </p>
    </div>
  );
}

function SetupVaultForm({ onClose }: { onClose: () => void }) {
  const setup = useSetupVault();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<SetupVaultValues>({
    resolver: zodResolver(setupVaultSchema),
    defaultValues: { passphrase: "", confirm: "" },
  });
  const passphrase = useWatch({ control, name: "passphrase" }) ?? "";

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await setup.mutateAsync(values.passphrase);
      toast({ title: "Vault is ready.", tone: "success" });
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.fieldError("passphrase")) {
        setError("passphrase", { message: error.fieldError("passphrase") });
        return;
      }
      setServerError(describeErrorWithNextStep(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-[13px] leading-[1.55] text-ink-soft">
        GraderKit derives one AES-256 key from this passphrase. It cannot recover the
        passphrase.
      </p>
      <Field
        id="vault-passphrase"
        label="Passphrase"
        helper="Use at least 10 characters."
        error={errors.passphrase?.message}
      >
        <Input
          id="vault-passphrase"
          type="password"
          autoComplete="new-password"
          invalid={Boolean(errors.passphrase)}
          {...describedBy("vault-passphrase", "Use at least 10 characters.", errors.passphrase?.message)}
          {...register("passphrase")}
        />
      </Field>
      <StrengthBar value={passphrase} />
      <Field id="vault-confirm" label="Repeat passphrase" error={errors.confirm?.message}>
        <Input
          id="vault-confirm"
          type="password"
          autoComplete="new-password"
          invalid={Boolean(errors.confirm)}
          {...describedBy("vault-confirm", undefined, errors.confirm?.message)}
          {...register("confirm")}
        />
      </Field>
      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" pending={setup.isPending}>
          Set up vault
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function UnlockVaultForm({ onClose }: { onClose: () => void }) {
  const unlock = useUnlockVault();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PassphraseValues>({
    resolver: zodResolver(passphraseSchema),
    defaultValues: { passphrase: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await unlock.mutateAsync(values.passphrase);
      toast({ title: "Vault is unlocked.", tone: "success" });
      onClose();
    } catch (error) {
      setServerError(describeErrorWithNextStep(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field
        id="unlock-passphrase"
        label="Passphrase"
        error={errors.passphrase?.message}
      >
        <Input
          id="unlock-passphrase"
          type="password"
          autoComplete="current-password"
          autoFocus
          invalid={Boolean(errors.passphrase)}
          {...describedBy("unlock-passphrase", undefined, errors.passphrase?.message)}
          {...register("passphrase")}
        />
      </Field>
      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" pending={unlock.isPending}>
          Unlock
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const statusQuery = useVaultStatus();
  const lockMutation = useLockVault();
  const { toast } = useToast();
  const [dialog, setDialog] = useState<"setup" | "unlock" | null>(null);

  const openSetup = useCallback(() => setDialog("setup"), []);
  const openUnlock = useCallback(() => setDialog("unlock"), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const lock = useCallback(() => {
    lockMutation.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "Vault is locked." });
      },
      onError: (error) => {
        toast({
          title: "The vault did not lock.",
          description: describeErrorWithNextStep(error),
          tone: "danger",
        });
      },
    });
  }, [lockMutation, toast]);

  return (
    <VaultContext.Provider
      value={{
        status: statusQuery.data ?? null,
        isLoading: statusQuery.isLoading,
        isError: statusQuery.isError,
        refetch: () => {
          void statusQuery.refetch();
        },
        openSetup,
        openUnlock,
        lock,
        isLocking: lockMutation.isPending,
      }}
    >
      {children}
      <Dialog
        open={dialog === "setup"}
        onClose={closeDialog}
        title="Set up the vault"
        description="The vault encrypts your provider keys with one passphrase."
        initialFocusSelector="#vault-passphrase"
      >
        {dialog === "setup" ? <SetupVaultForm onClose={closeDialog} /> : null}
      </Dialog>
      <Dialog
        open={dialog === "unlock"}
        onClose={closeDialog}
        title="Unlock the vault"
        description="Enter the passphrase to load the stored provider keys."
        initialFocusSelector="#unlock-passphrase"
      >
        {dialog === "unlock" ? <UnlockVaultForm onClose={closeDialog} /> : null}
      </Dialog>
    </VaultContext.Provider>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea, describedBy } from "@/components/ui/form-controls";
import { ApiError, describeError } from "@/lib/api/client";
import type { Case } from "@/lib/api/client";

import { useUpdateCase } from "../queries";
import { caseFormSchema, type CaseFormValues } from "../schemas";

function CaseForm({
  caseItem,
  projectId,
  onClose,
}: {
  caseItem: Case;
  projectId: number;
  onClose: () => void;
}) {
  const updateCase = useUpdateCase(caseItem.id, projectId);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CaseFormValues>({
    resolver: zodResolver(caseFormSchema),
    defaultValues: {
      question: caseItem.question,
      ai_response: caseItem.ai_response,
      system_prompt: caseItem.system_prompt ?? "",
      expected_output: caseItem.expected_output ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await updateCase.mutateAsync({
        question: values.question,
        ai_response: values.ai_response,
        system_prompt: values.system_prompt.trim() ? values.system_prompt : null,
        expected_output: values.expected_output.trim() ? values.expected_output : null,
      });
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        let mapped = false;
        for (const field of [
          "question",
          "ai_response",
          "system_prompt",
          "expected_output",
        ] as const) {
          const message = error.fieldError(field);
          if (message) {
            setError(field, { message });
            mapped = true;
          }
        }
        if (mapped) {
          return;
        }
      }
      setServerError(describeError(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field id="case-question" label="Question" error={errors.question?.message}>
        <Textarea
          id="case-question"
          rows={3}
          invalid={Boolean(errors.question)}
          {...describedBy("case-question", undefined, errors.question?.message)}
          {...register("question")}
        />
      </Field>
      <Field id="case-response" label="Response" error={errors.ai_response?.message}>
        <Textarea
          id="case-response"
          rows={5}
          invalid={Boolean(errors.ai_response)}
          {...describedBy("case-response", undefined, errors.ai_response?.message)}
          {...register("ai_response")}
        />
      </Field>
      <Field
        id="case-system-prompt"
        label="System prompt"
        optional
        helper="Leave empty to use the project system prompt."
        error={errors.system_prompt?.message}
      >
        <Textarea
          id="case-system-prompt"
          rows={3}
          mono
          invalid={Boolean(errors.system_prompt)}
          {...describedBy(
            "case-system-prompt",
            "Leave empty to use the project system prompt.",
            errors.system_prompt?.message,
          )}
          {...register("system_prompt")}
        />
      </Field>
      <Field
        id="case-expected"
        label="Expected output"
        optional
        error={errors.expected_output?.message}
      >
        <Textarea
          id="case-expected"
          rows={2}
          invalid={Boolean(errors.expected_output)}
          {...describedBy("case-expected", undefined, errors.expected_output?.message)}
          {...register("expected_output")}
        />
      </Field>
      {serverError ? (
        <p role="alert" className="rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.5] text-danger">
          {serverError}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" pending={updateCase.isPending}>
          Save case
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function CaseFormDialog({
  caseItem,
  projectId,
  open,
  onClose,
}: {
  caseItem: Case | null;
  projectId: number;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open && caseItem !== null}
      onClose={onClose}
      title="Edit case"
      description="Changes apply to future runs. Old runs keep their saved copy of the case."
      className="max-w-[560px]"
    >
      {open && caseItem ? (
        <CaseForm caseItem={caseItem} projectId={projectId} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}

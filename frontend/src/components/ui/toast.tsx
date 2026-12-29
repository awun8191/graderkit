"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cx } from "@/lib/format";

import { XIcon } from "./icons";

type ToastTone = "default" | "success" | "danger";

type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
};

type ToastItem = ToastInput & { id: number; tone: ToastTone };

type ToastContextValue = {
  toast: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = nextToastId++;
      const item: ToastItem = { ...input, id, tone: input.tone ?? "default" };
      setItems((current) => [...current, item]);
      const timer = setTimeout(() => dismiss(id), 5000);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[calc(100vw-32px)] max-w-[360px] flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-lg border border-ink bg-ink px-4 py-3 text-canvas"
          >
            <span
              aria-hidden="true"
              className={cx(
                "mt-1 size-2 shrink-0",
                item.tone === "danger"
                  ? "bg-danger"
                  : item.tone === "success"
                    ? "bg-success"
                    : "bg-accent-bright",
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium leading-[1.4]">{item.title}</p>
              {item.description ? (
                <p className="mt-1 text-[12px] leading-[1.5] text-canvas/80">
                  {item.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="-mr-1 -mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-lg text-canvas/80 transition-colors duration-150 ease-ui hover:bg-canvas/10 hover:text-canvas"
            >
              <XIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

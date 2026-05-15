import React, { createContext, useCallback, useContext, useState, useEffect } from "react";
import { cn } from "@/lib/utils";

type ToastVariant = "default" | "success" | "error";

interface Toast {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
}

type ToastInput = { title?: string; message: string; variant?: ToastVariant };

interface ToastContextValue {
  push: (t: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let toastRoot: ToastContextValue | null = null;

export function toast(opts: { title?: string; message: string; variant?: ToastVariant }) {
  toastRoot?.push(opts);
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((t: ToastInput) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, variant: t.variant ?? "default", title: t.title, message: t.message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    toastRoot = { push };
    return () => {
      toastRoot = null;
    };
  }, [push]);

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto min-w-[260px] max-w-sm rounded border bg-[var(--paper-soft)] px-4 py-3 shadow-lg animate-in",
            t.variant === "success" && "border-[var(--olive)]/40",
            t.variant === "error" && "border-[var(--rust)]/40",
            t.variant === "default" && "border-[var(--rule)]",
          )}
        >
          {t.title && <div className="font-medium text-sm mb-0.5">{t.title}</div>}
          <div className="text-sm text-[var(--ink-soft)]">{t.message}</div>
        </div>
      ))}
    </div>
  );
}

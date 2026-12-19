"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon, InfoIcon } from "@/components/icons";
import { cn } from "@/lib/navigation";

const panel =
  "m-auto rounded-card border border-border-strong bg-surface text-fg shadow-card backdrop:bg-fg/25 " +
  "opacity-0 scale-95 transition-[opacity,scale,display,overlay] transition-discrete duration-200 ease-spring " +
  "open:opacity-100 open:scale-100 starting:open:opacity-0 starting:open:scale-95";

/**
 * Native modal <dialog>, open while mounted. Esc and backdrop clicks close it.
 * Animated the same way as the Apps menu.
 */
export function Modal({
  onClose,
  className,
  label,
  children,
}: {
  onClose: () => void;
  className?: string;
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className={cn(panel, className)}
    >
      {children}
    </dialog>
  );
}

const iconButton =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-fg-subtle " +
  "transition-[color,background-color,scale] duration-150 hover:bg-surface-muted hover:text-fg active:scale-95 [&_svg]:size-4";

/** An "i" button that opens an explanation in a dialog. */
export function InfoButton({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={title} aria-haspopup="dialog" onClick={() => setOpen(true)} className={iconButton}>
        <InfoIcon />
      </button>
      {open && (
        <Modal
          label={title}
          onClose={() => setOpen(false)}
          className="max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] p-0"
        >
          {/* Padding goes here, not on the dialog, where a click on it would count as the backdrop. */}
          <div className="p-5 sm:p-6">
            <header className="flex items-start justify-between gap-4">
              <h2 className="font-display text-2xl leading-tight font-bold uppercase">{title}</h2>
              <form method="dialog">
                <button aria-label="Close" className={iconButton}>
                  <CloseIcon />
                </button>
              </form>
            </header>
            <div className="mt-3 text-sm text-fg-muted">{children}</div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** A button that asks for confirmation in a dialog before running `onConfirm`. */
export function ConfirmButton({
  title,
  message,
  confirmLabel,
  onConfirm,
  children,
  ...button
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  children: React.ReactNode;
} & Omit<React.ComponentProps<"button">, "onClick" | "title" | "type">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} {...button}>
        {children}
      </button>
      {open && (
        <Modal label={title} onClose={() => setOpen(false)} className="w-[min(24rem,calc(100vw-2rem))] p-6">
          <h2 className="font-display text-2xl leading-tight font-bold uppercase">{title}</h2>
          <p className="mt-2 text-sm text-fg-muted">{message}</p>
          <form method="dialog" className="mt-6 flex justify-end gap-2">
            <button className="rounded-full px-4 py-2 text-sm font-medium text-fg-muted transition-[color,scale] duration-150 hover:text-fg active:scale-95">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="rounded-full bg-danger px-4 py-2 text-sm font-semibold text-white transition-[scale,opacity] duration-150 hover:opacity-90 active:scale-95"
            >
              {confirmLabel}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}

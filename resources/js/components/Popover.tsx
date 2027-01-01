import { useEffect, useRef, useState, type ReactNode } from "react";
export function Popover({
  label,
  trigger,
  children,
  className = "",
  panel = "right-0 top-full mt-2 w-52",
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  panel?: string;
}) {
  const [open, set] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) set(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        set(false);
        button.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className={className}
        aria-label={label}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div
          className={"admin-popup " + panel}
          onClick={(e) => {
            if ((e.target as Element).closest("a")) set(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, Loader2, X, Check } from "lucide-react";

export const cx = (...a) => a.filter(Boolean).join(" ");

const variants = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 shadow-sm",
  secondary: "bg-white text-ink border border-line hover:bg-brand-50",
  ghost: "text-ink hover:bg-brand-50",
  danger: "bg-white text-owe border border-owe/30 hover:bg-owe-50",
};
export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...p }) {
  return (
    <button
      disabled={disabled || loading}
      className={cx("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer",
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm", variants[variant], className)}
      {...p}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const inputCls = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm placeholder:text-muted/70 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ className, children, ...p }) {
  return <div className={cx("rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(22,48,46,.04)]", className)} {...p}>{children}</div>;
}

export function Alert({ children, tone = "error" }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm", tone === "error" ? "bg-owe-50 text-owe" : "bg-brand-50 text-brand-800")}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function Loading({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-20" />)}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <Card className="p-8 text-center">
      <AlertCircle className="mx-auto size-8 text-owe" aria-hidden />
      <p className="mt-3 font-semibold">We couldn't load this</p>
      <p className="mt-1 text-sm text-muted">{error?.message}</p>
      {onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>Try again</Button>}
    </Card>
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <Card className="border-dashed p-10 text-center">
      {Icon && <div className="mx-auto grid size-12 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon className="size-6" aria-hidden /></div>}
      <p className="mt-4 font-display text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/40 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("pop max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6", wide ? "sm:max-w-xl" : "sm:max-w-md")}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 hover:bg-brand-50 cursor-pointer"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = "success") => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, message, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx("pop pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg", t.tone === "error" ? "bg-owe" : "bg-ink")}>
            {t.tone === "error" ? <AlertCircle className="size-4" /> : <CheckCircle2 className="size-4" />}{t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function CopyButton({ text, label = "Copy", size = "sm" }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  return (
    <Button variant="secondary" size={size} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }
      catch { toast("Couldn't copy. Select the text and copy it manually.", "error"); }
    }}>
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}{done ? "Copied" : label}
    </Button>
  );
}

export function Avatar({ name, size = "md" }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  const tones = ["bg-brand-100 text-brand-800", "bg-[#f1e3c8] text-[#7a5516]", "bg-[#dfe6f3] text-[#2f4a7a]", "bg-[#efdcd5] text-[#8a3f1f]"];
  return <span className={cx("grid shrink-0 place-items-center rounded-full font-bold", size === "sm" ? "size-8 text-xs" : "size-10 text-sm", tones[hue])} aria-hidden>{name.trim()[0]?.toUpperCase()}</span>;
}

export function PageHeader({ title, sub, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

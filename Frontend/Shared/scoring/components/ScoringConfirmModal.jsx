export default function ScoringConfirmModal({ open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel, variant }) {
  if (!open) return null;

  const buttonClass = variant === "danger"
    ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground"
    : "bg-link hover:bg-primary/90 text-link-foreground";

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card">
        <div className="space-y-4 p-6">
          {title ? <h3 className="text-lg font-bold text-foreground">{title}</h3> : null}
          <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button type="button" onClick={onCancel} className="min-h-11 flex-1 rounded-xl bg-black/5 py-3 text-sm font-bold capitalize text-muted-foreground">
            {cancelLabel || "Cancel"}
          </button>
          <button type="button" onClick={onConfirm} className={`min-h-11 flex-1 rounded-xl py-3 text-sm font-bold capitalize ${buttonClass}`}>
            {confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

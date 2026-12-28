import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useApp } from "../../store/AppContext";

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.kind}`}>
          {toast.kind === "success" && <CheckCircle2 size={15} style={{ color: "var(--om-green)", flexShrink: 0, marginTop: 1 }} />}
          {toast.kind === "error" && <AlertCircle size={15} style={{ color: "var(--om-red)", flexShrink: 0, marginTop: 1 }} />}
          {toast.kind === "info" && <Info size={15} style={{ color: "var(--om-accent)", flexShrink: 0, marginTop: 1 }} />}
          <div style={{ flex: 1 }}>{toast.message}</div>
          <button
            className="btn-ghost"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss"
            style={{ color: "var(--text-muted)" }}
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
};

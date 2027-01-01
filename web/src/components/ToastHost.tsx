import { CheckCircle2 } from 'lucide-react';
import type { ToastItem } from '../hooks/useToast';

interface ToastHostProps {
  toasts: ToastItem[];
}

export function ToastHost({ toasts }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-host" role="status" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          <CheckCircle2 size={15} className="text-success" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}

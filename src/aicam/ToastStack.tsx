import React, { useCallback, useMemo, useState } from 'react';
import { ToastKind } from './types';
import { nowId } from './utils';

export type Toast = { id: string; kind: ToastKind; message: string };

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nowId('toast');
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const api = useMemo(() => ({ toasts, push }), [toasts, push]);
  return api;
}

export const ToastStack: React.FC<{ toasts: Toast[] }> = ({ toasts }) => {
  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
};


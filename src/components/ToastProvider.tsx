'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div aria-live="polite" aria-atomic="true" style={styles.container}>
        <AnimatePresence>
          {toasts.map((t) => {
            const palette =
              t.variant === 'success'
                ? { bg: '#283D16', border: '#66752A', icon: CheckCircle2 }
                : t.variant === 'error'
                  ? { bg: '#BA1A1A', border: '#111111', icon: AlertCircle }
                  : { bg: '#111111', border: '#111111', icon: Info };
            const Icon = palette.icon;

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                role="status"
                style={{
                  ...styles.toast,
                  background: palette.bg,
                  borderColor: palette.border,
                }}
              >
                <Icon size={16} color="#FFFFFF" style={{ flexShrink: 0, marginTop: 1 }} />
                <span style={styles.msg}>{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  style={styles.closeBtn}
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'fixed',
    top: 20,
    right: 20,
    zIndex: 100,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxWidth: 380,
    width: 'calc(100vw - 32px)',
    pointerEvents: 'none',
  },
  toast: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '12px 14px',
    color: '#FFFFFF',
    border: '1px solid',
    borderRadius: 0,
    fontSize: 13.5,
    lineHeight: 1.4,
  },
  msg: {
    flex: 1,
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.8)',
    cursor: 'pointer',
    padding: 2,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },
};

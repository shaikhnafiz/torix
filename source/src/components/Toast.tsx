import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X, FolderOpen } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    // Auto-dismiss all informational, completion, and error toasts after 5 seconds (5000ms)
    const duration = toast.duration ?? 5000;
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, duration);

    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onDismiss]);

  const isSuccess = toast.type === 'success';
  const isError = toast.type === 'error';

  return (
    <div
      className="pointer-events-auto flex items-center gap-3 px-5 py-3.5 bg-card border border-[#E7DEC9] rounded-2xl shadow-ambient-lg animate-in fade-in slide-in-from-bottom-3 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] transition-all max-w-lg"
    >
      {/* Tactile Icon Badge */}
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          isSuccess
            ? 'bg-[#E5ECE7] text-[#2E5A44]'
            : isError
            ? 'bg-[#FBEBE7] text-[#D96B43]'
            : 'bg-[#F2ECE1] text-[#1E1B18]'
        }`}
      >
        {isSuccess && <CheckCircle2 className="w-5 h-5" strokeWidth={2.25} />}
        {isError && <AlertCircle className="w-5 h-5" strokeWidth={2.25} />}
        {!isSuccess && !isError && <Info className="w-5 h-5" strokeWidth={2.25} />}
      </div>

      {/* Message */}
      <p className="text-xs md:text-sm font-semibold text-espresso leading-snug select-text truncate max-w-xs md:max-w-sm">
        {toast.message}
      </p>

      {/* Confident Clickable Action Button (e.g. Open Folder) */}
      {toast.action && (
        <button
          onClick={() => {
            toast.action?.onClick();
            onDismiss(toast.id);
          }}
          className="ml-1.5 px-3 py-1.5 bg-forest hover:bg-forest-hover active:scale-[0.95] text-white text-xs font-bold rounded-xl shadow-ambient-sm flex items-center gap-1.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" strokeWidth={2.25} />
          <span>{toast.action.label}</span>
        </button>
      )}

      {/* Manual Dismiss Button */}
      <button
        onClick={() => onDismiss(toast.id)}
        className="p-1 -mr-1 text-taupe hover:text-espresso rounded-lg hover:bg-cream-hover active:scale-[0.95] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 cursor-pointer"
        aria-label="Close"
      >
        <X className="w-4 h-4" strokeWidth={2.25} />
      </button>
    </div>
  );
};

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2.5 pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

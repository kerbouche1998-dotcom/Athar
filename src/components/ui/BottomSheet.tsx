import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { pushOverlayClose } from '../../utils/overlayStack';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'md:max-w-xl',
}: BottomSheetProps) {
  const sheetId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const popOverlay = pushOverlayClose(`sheet:${sheetId}`, () => onCloseRef.current());
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      popOverlay();
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, sheetId]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Sheet'}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.4 }}
            transition={{ type: 'spring', damping: 30, stiffness: 360 }}
            className={`relative z-10 w-full ${maxWidthClass} bg-surface border-t md:border border-subtle rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[calc(92dvh-var(--safe-top))] flex flex-col overflow-hidden pb-safe`}
          >
            <div className="pt-2.5 pb-1 flex justify-center md:hidden">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {title && (
              <div className="flex items-center justify-between px-5 py-2.5 border-b border-subtle shrink-0">
                <h2 className="text-base font-bold text-primary truncate">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-elevated transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}

            <div className="overflow-y-auto overscroll-contain flex-1 px-5 py-4">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

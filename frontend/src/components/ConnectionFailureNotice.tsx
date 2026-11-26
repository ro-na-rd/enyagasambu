'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, X } from '@/lib/icons';

export default function ConnectionFailureNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = () => {
      setVisible(true);
    };
    window.addEventListener('api-connection-error', show);
    return () => window.removeEventListener('api-connection-error', show);
  }, []);

  if (!visible) return null;

  return (
    <div role="alert" className="fixed bottom-5 left-1/2 z-[100] flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-xl">
      <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
      <p className="flex-1">Connection failed. The result could not be confirmed. Check the current status before retrying.</p>
      <button type="button" onClick={() => setVisible(false)} aria-label="Dismiss connection error" className="shrink-0 rounded p-1 text-red-600 hover:bg-red-100">
        <X size={16} />
      </button>
    </div>
  );
}

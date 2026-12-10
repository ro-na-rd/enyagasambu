'use client';
import { useState } from 'react';

interface ExportButtonsProps {
  id: number;
  reference: string;
}

export default function ExportButtons({ id, reference }: ExportButtonsProps) {
  const [busy, setBusy] = useState<'pdf' | 'docx' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async (format: 'pdf' | 'docx') => {
    setBusy(format);
    setError(null);
    try {
      const token = localStorage.getItem('nmo_token');
      const res = await fetch(
        `/api/tax-advisor/requests/${id}/export?format=${format}`,
        {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }
      );
      if (!res.ok) {
        if (res.status === 429) throw new Error('Too many downloads. Please wait a minute.');
        if (res.status === 403) throw new Error('You are not authorized to export this request.');
        if (res.status === 404) throw new Error('Request not found.');
        throw new Error('Download failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), {
        href: url,
        download: `${reference}.${format}`,
      });
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Download failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all disabled:opacity-50"
        disabled={!!busy}
        onClick={() => download('pdf')}
        style={{ background: busy === 'pdf' ? '#9ca3af' : '#0f1e42' }}
      >
        {busy === 'pdf' ? 'Preparing PDF…' : 'Download PDF'}
      </button>
      <button
        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all disabled:opacity-50 border border-white/20"
        disabled={!!busy}
        onClick={() => download('docx')}
        style={{ background: busy === 'docx' ? '#9ca3af' : '#d97706' }}
      >
        {busy === 'docx' ? 'Preparing Word…' : 'Download Word'}
      </button>
      {error && (
        <p className="text-[10px] text-red-600 font-medium bg-red-50 border border-red-100 rounded px-2 py-1">
          {error}
        </p>
      )}
    </div>
  );
}

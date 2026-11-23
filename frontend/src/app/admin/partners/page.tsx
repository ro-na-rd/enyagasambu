'use client';
import AppImage from '@/components/AppImage';
import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import {
  Users, Plus, Trash2, Edit3, X, Check, Save, Camera, Globe,
} from '@/lib/icons';
import PhotoCropEditor from '@/components/PhotoCropEditor';

const BRAND = { navy: '#0f1e42', navyLight: '#1a2d5a', orange: '#E85D04', orangeDark: '#c44d00' };

interface Partner {
  id: number;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const emptyForm = {
  name: '',
  website_url: '',
  logoFile: null as File | null,
  logoPreview: '',
  active: 1 as number,
  sort_order: 0,
};

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';
}

export default function AdminPartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const flash = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3000);
  };

  const fetchPartners = useCallback(() => {
    api.get('/partners/admin')
      .then(({ data }) => setPartners(data.partners || []))
      .catch(() => flash('error', 'Failed to load partners'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchPartners(); }, [fetchPartners]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setRemoveLogo(false);
    setShowModal(true);
  };

  const openEdit = (p: Partner) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      website_url: p.website_url || '',
      logoFile: null,
      logoPreview: p.logo_url || '',
      active: p.active,
      sort_order: p.sort_order,
    });
    setRemoveLogo(false);
    setShowModal(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setForm((f) => ({
      ...f,
      logoFile: file,
      logoPreview: file ? URL.createObjectURL(file) : f.logoPreview,
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) return flash('error', 'Partner name is required');
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('website_url', form.website_url);
      fd.append('active', String(form.active));
      fd.append('sort_order', String(form.sort_order || 0));
      if (removeLogo) fd.append('remove_logo', 'true');
      if (form.logoFile) fd.append('logo', form.logoFile);

      if (editingId) {
        await api.put(`/partners/admin/${editingId}`, fd);
        flash('success', 'Partner updated');
      } else {
        await api.post('/partners/admin', fd);
        flash('success', 'Partner created');
      }
      setShowModal(false);
      setRemoveLogo(false);
      fetchPartners();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Save failed';
      flash('error', message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async (id: number) => {
    try {
      await api.delete(`/partners/admin/${id}`);
      flash('success', 'Partner deleted');
      fetchPartners();
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete partner';
      flash('error', message);
    } finally {
      setDeleting(null);
    }
  };

  const activePartners = partners.filter((p) => p.active === 1).sort((a, b) => a.sort_order - b.sort_order);
  const allCount = partners.length;
  const activeCount = activePartners.length;

  return (
    <div className="p-4 lg:p-8 animate-fadeInUp">
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${BRAND.orange}15` }}>
            <Globe size={18} style={{ color: BRAND.orange }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Our Partners</h1>
            <p className="text-sm text-gray-600 mt-0.5">Manage partner logos shown on the About page</p>
          </div>
        </div>
      </div>

      {msg && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold shadow-lg transition-all ${msg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {msg.type === 'success' ? <Check size={16} /> : <X size={16} />}
          {msg.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex gap-2 text-sm">
          <span className="text-gray-600">Total:</span>
          <span className="font-bold text-gray-900">{allCount}</span>
          <span className="ml-3 text-gray-600">Active:</span>
          <span className="font-bold text-[#1a6b3a]">{activeCount}</span>
        </div>
        <button onClick={openCreate}
          className="text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 hover:opacity-90"
          style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
          <Plus size={16} /> Add Partner
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl p-12 text-center text-gray-400" style={{ background: '#fff', border: '1px solid rgba(0,0,0,0.05)' }}>
          Loading partners...
        </div>
      ) : partners.length === 0 ? (
        <div className="rounded-2xl p-12 text-center text-gray-400" style={{ background: '#fff', border: '1px solid rgba(0,0,0,0.05)' }}>
          No partners yet. Click “Add Partner” to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {partners.map((p) => (
            <div key={p.id} className="rounded-2xl p-4 flex flex-col items-center text-center" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
              <div className="relative mb-3">
                <div className="w-24 h-24 rounded-full flex items-center justify-center overflow-hidden mx-auto"
                  style={{ background: p.logo_url ? 'transparent' : BRAND.navy, border: `3px solid ${BRAND.orange}` }}>
                  {p.logo_url
                    ? <AppImage src={p.logo_url} alt={p.name} className="w-full h-full object-cover" style={{ objectPosition: 'center' }} />
                    : initialsOf(p.name)}
                </div>
                {p.active === 0 && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold px-2 py-0.5 rounded-full bg-gray-700 text-white">Hidden</span>
                )}
              </div>
              <p className="font-bold text-sm text-gray-800 truncate mx-2">{p.name}</p>
              <p className="text-xs text-gray-500 mb-2">{p.website_url || '—'}</p>

              <div className="flex items-center gap-1 mt-auto pt-2">
                <button onClick={() => openEdit(p)}
                  className="p-1.5 rounded-lg transition hover:bg-gray-100" style={{ color: BRAND.orange }} title="Edit">
                  <Edit3 size={15} />
                </button>
                {deleting === p.id ? (
                  <span className="flex items-center gap-1">
                    <button onClick={() => confirmDelete(p.id)}
                      className="text-[10px] font-bold px-2 py-1 rounded bg-red-500 text-white hover:bg-red-600 transition">Yes</button>
                    <button onClick={() => setDeleting(null)}
                      className="text-[10px] font-bold px-2 py-1 rounded bg-gray-200 text-gray-600 hover:bg-gray-300 transition">No</button>
                  </span>
                ) : (
                  <button onClick={() => setDeleting(p.id)}
                    className="p-1.5 rounded-lg transition hover:bg-red-50 text-red-500" title="Delete">
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editingId ? 'Edit Partner' : 'Add Partner'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-2 rounded-lg hover:bg-gray-100 transition">
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="mb-1">
                <label className="relative cursor-pointer group block text-center">
                  <div className="w-24 h-24 rounded-full mx-auto flex items-center justify-center text-white text-3xl font-bold overflow-hidden relative"
                    style={{ background: form.logoPreview ? 'transparent' : BRAND.navy, border: `3px solid ${BRAND.orange}` }}>
                    {form.logoPreview
                      ? <AppImage src={form.logoPreview} alt="preview" className="w-full h-full object-cover" />
                      : initialsOf(form.name || '?')}
                  </div>
                  <span className="absolute inset-0 rounded-full flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition text-white"
                    style={{ inset: 'auto 0 0 0', height: '100%', margin: '0 auto', width: 96 }}>
                    <Camera size={20} />
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                </label>
                <p className="text-center text-xs text-gray-400 -mt-1 mb-2">
                  Click to upload a partner logo
                </p>
                {editingId && form.logoPreview && !form.logoFile && (
                  <button
                    onClick={() => {
                      setRemoveLogo(true);
                      setForm((f) => ({ ...f, logoPreview: '', logoFile: null }));
                    }}
                    className="text-xs font-semibold text-red-500 hover:text-red-600 underline mb-2 block"
                  >
                    Remove logo
                  </button>
                )}
              </div>

              {form.logoPreview && (
                <div className="rounded-2xl p-4" style={{ background: '#fafbff', border: '1px solid rgba(0,0,0,0.05)' }}>
                  <p className="text-center text-xs font-semibold text-gray-600 mb-3">
                    Adjust how the logo is displayed
                  </p>
                  <PhotoCropEditor
                    src={form.logoPreview}
                    initialPosition="center"
                    initialZoom={1}
                    onChange={() => {}}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Partner Name *</label>
                <input type="text" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Kigali Business Lab"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-orange-400" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Website URL</label>
                <input type="url" value={form.website_url}
                  onChange={(e) => setForm((f) => ({ ...f, website_url: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-orange-400" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Sort Order (lower = shown first)</label>
                <input type="number" value={form.sort_order}
                  onChange={(e) => setForm((f) => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))}
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-orange-400" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={form.active === 1}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked ? 1 : 0 }))}
                  className="rounded border-gray-200 text-orange-600 focus:ring-orange-500" />
                <label className="text-xs text-gray-600">Active (shown on About page)</label>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
              <button onClick={() => setShowModal(false)}
                className="px-4 py-2.5 text-sm font-semibold text-gray-600 rounded-xl hover:bg-gray-100 transition">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl transition hover:opacity-90 disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>
                <Save size={14} />
                {saving ? 'Saving...' : editingId ? 'Update Partner' : 'Create Partner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

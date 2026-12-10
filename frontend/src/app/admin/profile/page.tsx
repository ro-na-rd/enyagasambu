'use client';
import { useAuth } from '@/context/AuthContext';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { CheckCircle, AlertCircle, User, Lock, Eye, EyeOff, Loader2 } from '@/lib/icons';

const BRAND = {
  navy: '#0f1e42',
  navyDark: '#0a1430',
  orange: '#E85D04',
  orangeDark: '#c44d00',
};

export default function AdminProfilePage() {
  const { user, refreshUser } = useAuth();
  const [msg, setMsg] = useState<React.ReactNode>('');
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setForm({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user?.name, user?.email, user?.phone]);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSaving(true);
    try {
      await api.put('/admin/profile', form);
      await refreshUser();
      setMsg(<><CheckCircle size={14} className="inline" style={{ color: '#2ea043' }} /> Profile updated</>);
    } catch {
      setMsg(<><AlertCircle size={14} className="inline" style={{ color: '#f85149' }} /> Failed to update</>);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwMsg({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwMsg({ type: 'error', text: 'New password must be at least 6 characters' });
      return;
    }
    setPwLoading(true);
    setPwMsg(null);
    try {
      await api.post('/admin/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwMsg({ type: 'success', text: 'Password changed successfully' });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordForm(false);
    } catch (err: unknown) {
      setPwMsg({ type: 'error', text: (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to change password' });
    }
    setPwLoading(false);
  };

  if (!user) return null;

  const emailLocked = (user.executive_role || '').toLowerCase() === 'tax advisory client support specialist';

  return (
    <div className="p-4 lg:p-8 animate-fadeInUp">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${BRAND.orange}15` }}>
            <User size={18} style={{ color: BRAND.orange }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Profile</h1>
            <p className="text-sm text-gray-600 mt-0.5">Your account information</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl">
        <div className="rounded-2xl overflow-hidden mb-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <div className="h-20" style={{ background: `linear-gradient(90deg, ${BRAND.navy}, ${BRAND.orange})` }} />
          <div className="px-6 pb-6 -mt-10">
            <div className="flex items-end gap-4 mb-6">
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-xl border-4 border-white/20 shadow-md"
                style={{ background: `linear-gradient(135deg, ${BRAND.navy}, ${BRAND.orange})` }}>
                {user.name?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="pb-1">
                <p className="text-lg font-bold text-gray-900">{user.name}</p>
                <p className="text-xs text-gray-600">{user.email}</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="rounded-2xl p-6 mb-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Edit Profile</h2>
          {msg && <p className="text-sm mb-3 text-gray-700">{msg}</p>}
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="border rounded-lg pl-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={emailLocked}
                className="border rounded-lg pl-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30 disabled:cursor-not-allowed disabled:opacity-70"
                style={{ background: emailLocked ? '#eef1f4' : '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
              {emailLocked && (
                <p className="mt-1 text-[11px] text-gray-500">Your email can only be changed by an admin, CEO, CTO, or COO.</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="border rounded-lg pl-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
            </div>
            <button type="submit" disabled={saving} className="text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-60"
              style={{ background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDark})` }}>{saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Change Password</h2>
          <p className="text-sm text-gray-500 mb-4">Update your admin account password</p>

          {pwMsg && (
            <div className={`mb-4 text-sm font-medium px-3 py-2 rounded-lg ${pwMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
              {pwMsg.text}
            </div>
          )}

          {showPasswordForm ? (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    required
                    value={pwForm.currentPassword}
                    onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 pr-10 text-sm focus:ring-2 focus:ring-[#E85D04] focus:border-transparent outline-none"
                  />
                  <button type="button" onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showCurrentPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={pwForm.newPassword}
                    onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 pr-10 text-sm focus:ring-2 focus:ring-[#E85D04] focus:border-transparent outline-none"
                  />
                  <button type="button" onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.confirmPassword}
                  onChange={e => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[#E85D04] focus:border-transparent outline-none"
                />
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={pwLoading}
                  className="bg-[#E85D04] text-white text-sm font-bold px-5 py-2 rounded-lg hover:bg-[#c04a00] transition disabled:opacity-50 flex items-center gap-2">
                  {pwLoading ? <><Loader2 size={14} className="animate-spin" /> Changing...</> : 'Change Password'}
                </button>
                <button type="button" onClick={() => { setShowPasswordForm(false); setPwMsg(null); }}
                  className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2 rounded-lg border border-gray-200 transition">
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <button onClick={() => setShowPasswordForm(true)}
                className="w-full text-left text-sm text-gray-700 hover:bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-100 flex items-center gap-2 transition">
                <Lock size={16} /> Change Password
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

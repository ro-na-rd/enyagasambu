'use client';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Coins, Search, Users as UsersIcon, Filter, Check, X, Lock, Shield, RefreshCw, EyeOff, Loader2 } from '@/lib/icons';

const ORG = '#E85D04';
const NAVY = '#0f1e42';

interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  coins: number;
  role: string;
  can_post_free: boolean;
  is_suspended?: number;
  suspended_until?: string | null;
  suspension_reason?: string | null;
  created_at: string;
}

const roleColors: Record<string, string> = {
  user: 'bg-gray-500/10 text-gray-500',
  seller: 'bg-amber-500/10 text-amber-400',
  broker: 'bg-blue-500/10 text-blue-400',
  ambassador: 'bg-cyan-500/10 text-cyan-400',
  admin: 'bg-purple-500/10 text-purple-400',
};

const suspendColors: Record<string, string> = {
  0: 'bg-green-100 text-green-700',
  1: 'bg-red-100 text-red-700',
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(true);
  const [grantTarget, setGrantTarget] = useState<number | null>(null);
  const [grantAmount, setGrantAmount] = useState('');
  const [modalTarget, setModalTarget] = useState<{ id: number; role: string; action: 'reset-password' | 'renew-cert' | 'suspend' | 'unsuspend' } | null>(null);
  const [modalNewPassword, setModalNewPassword] = useState('');
  const [modalDuration, setModalDuration] = useState('365');
  const [modalLoading, setModalLoading] = useState(false);

  const load = (q = '', role = '') => {
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (role) params.set('role', role);
    api.get(`/admin/users?${params.toString()}`)
      .then(({ data }) => { setUsers(data.users); setTotal(data.total); })
      .finally(() => setFetching(false));
  };

  useEffect(() => { load(); }, []);

  const handleRole = async (userId: number, role: string) => {
    await api.patch(`/admin/users/${userId}/role`, { role });
    load(search, roleFilter);
  };

  const handleFreePosting = async (userId: number) => {
    await api.patch(`/admin/users/${userId}/free-posting`);
    load(search, roleFilter);
  };

  const handleGrant = async (userId: number) => {
    if (!grantAmount) return;
    await api.post(`/admin/users/${userId}/coins`, { coins: grantAmount, reason: 'admin_grant' });
    setGrantTarget(null); setGrantAmount('');
    load(search, roleFilter);
  };

  const openModal = (id: number, role: string, action: 'reset-password' | 'renew-cert' | 'suspend' | 'unsuspend') => {
    setModalTarget({ id, role, action });
    setModalNewPassword('');
    setModalDuration('365');
  };

  const closeModal = () => setModalTarget(null);

  const handleModalAction = async () => {
    if (!modalTarget) return;
    setModalLoading(true);
    try {
      if (modalTarget.action === 'reset-password') {
        await api.post(`/admin/users/${modalTarget.id}/reset-password`, { newPassword: modalNewPassword });
      } else if (modalTarget.action === 'renew-cert') {
        await api.post(`/admin/users/${modalTarget.id}/renew-certificate`, { role: modalTarget.role, duration_days: parseInt(modalDuration) || 365 });
      } else if (modalTarget.action === 'suspend') {
        await api.post(`/admin/users/${modalTarget.id}/suspend`, { reason: 'Admin action', duration_days: undefined });
      } else if (modalTarget.action === 'unsuspend') {
        await api.post(`/admin/users/${modalTarget.id}/unsuspend`);
      }
      closeModal();
      load(search, roleFilter);
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Action failed');
    } finally {
      setModalLoading(false);
    }
  };

  const handleSuspend = (u: User) => {
    if (u.is_suspended) {
      openModal(u.id, u.role, 'unsuspend');
    } else {
      openModal(u.id, u.role, 'suspend');
    }
  };

  return (
    <div className="p-4 lg:p-8 animate-fadeInUp">
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${ORG}15` }}>
            <UsersIcon size={18} style={{ color: ORG }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Users <span className="text-gray-600 text-base font-normal">({total})</span></h1>
            <p className="text-sm text-gray-600 mt-0.5">Manage all platform users &mdash; roles, coins, passwords, access</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setFetching(true); load(search, roleFilter); } }}
            placeholder="Search by name, email or phone…"
            className="border rounded-lg pl-9 pr-3 py-2 text-sm w-full"
            style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }}
          />
        </div>
        <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setFetching(true); load(search, e.target.value); }}
          className="border rounded-lg px-3 py-2 text-sm"
          style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }}>
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="seller">Seller</option>
          <option value="broker">Broker</option>
          <option value="ambassador">Ambassador</option>
          <option value="admin">Admin</option>
        </select>
        <button onClick={() => { setFetching(true); load(search, roleFilter); }}
          className="text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
          style={{ background: ORG }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#c44d00'}
          onMouseLeave={(e) => e.currentTarget.style.background = ORG}>
          <Filter size={14} className="inline mr-1" /> Filter
        </button>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200" style={{ background: '#f0f2f5' }}>
                <th className="text-left px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">User</th>
                <th className="text-left px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Phone</th>
                <th className="text-center px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Coins</th>
                <th className="text-center px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Free Post</th>
                <th className="text-center px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Access</th>
                <th className="text-center px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Role</th>
                <th className="text-center px-4 py-3 text-gray-500 text-xs uppercase font-semibold tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {fetching ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-600">Loading…</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-600">No users found</td></tr>
              ) : users.map((u, idx) => (
                <tr key={u.id} className="hover:bg-gray-50 transition" style={{ animationDelay: `${idx * 0.03}s` }}>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                        style={{ background: `linear-gradient(135deg, ${NAVY}, #0f1e42)` }}>
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{u.name}</p>
                        <p className="text-xs text-gray-600">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-gray-500">{u.phone || '—'}</td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="font-semibold" style={{ color: ORG }}>
                      <Coins size={14} className="inline mr-0.5" /> {u.coins}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <button onClick={() => handleFreePosting(u.id)}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full transition ${
                        u.can_post_free
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}>
                      {u.can_post_free ? <><Check size={12} /> Free</> : <><X size={12} /> No</>}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${suspendColors[u.is_suspended ? '1' : '0']}`}>
                      {u.is_suspended ? <><EyeOff size={10} className="inline mr-1" /> Blocked</> : <><Check size={10} className="inline mr-1" /> Active</>}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${roleColors[u.role] || 'bg-gray-500/10 text-gray-600'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2 justify-center flex-wrap">
                      <select
                        value={u.role}
                        onChange={(e) => handleRole(u.id, e.target.value)}
                        className="border rounded px-2 py-1 text-xs"
                        style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }}>
                        <option value="user">User</option>
                        <option value="seller">Seller</option>
                        <option value="broker">Broker</option>
                        <option value="ambassador">Ambassador</option>
                        <option value="admin">Admin</option>
                      </select>
                      {grantTarget === u.id ? (
                        <div className="flex items-center gap-1">
                          <input type="number" value={grantAmount}
                            onChange={(e) => setGrantAmount(e.target.value)}
                            placeholder="coins" className="border rounded px-2 py-1 text-xs w-16"
                            style={{ background: '#f6f8fa', borderColor: '#d0d7de', color: '#1a1a1a' }} />
                          <button onClick={() => handleGrant(u.id)} className="text-green-400 text-xs font-semibold hover:underline">Grant</button>
                          <button onClick={() => setGrantTarget(null)} className="text-gray-600 text-xs hover:underline">X</button>
                        </div>
                      ) : (
                        <button onClick={() => setGrantTarget(u.id)}
                          className="text-xs font-semibold hover:underline"
                          style={{ color: ORG }}>+ Coins</button>
                      )}
                      {(u.role === 'broker' || u.role === 'ambassador') && (
                        <>
                          <button onClick={() => openModal(u.id, u.role, 'reset-password')}
                            className="text-xs font-semibold hover:underline text-blue-600">Reset Password</button>
                          <button onClick={() => openModal(u.id, u.role, 'renew-cert')}
                            className="text-xs font-semibold hover:underline text-blue-600">Renew Cert</button>
                        </>
                      )}
                      <button onClick={() => handleSuspend(u)}
                        className="text-xs font-semibold hover:underline"
                        style={{ color: u.is_suspended ? '#2ea043' : '#dc2626' }}>
                        {u.is_suspended ? 'Unblock' : 'Block'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-gray-900 mb-4">
              {modalTarget.action === 'reset-password' ? 'Reset Password' :
               modalTarget.action === 'renew-cert' ? 'Renew Certificate' :
               modalTarget.action === 'suspend' ? 'Block User' : 'Unblock User'}
            </h3>
            {modalTarget.action === 'reset-password' && (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">Set a new password for {modalTarget.role} user #{modalTarget.id}</p>
                <input
                  type="password"
                  value={modalNewPassword}
                  onChange={e => setModalNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="border rounded-lg px-3 py-2.5 text-sm w-full focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  style={{ background: '#f6f8fa', borderColor: '#d0d7de' }}
                />
              </div>
            )}
            {modalTarget.action === 'renew-cert' && (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">Renew {modalTarget.role} certificate validity</p>
                <input
                  type="number"
                  value={modalDuration}
                  onChange={e => setModalDuration(e.target.value)}
                  placeholder="Days"
                  className="border rounded-lg px-3 py-2.5 text-sm w-full max-w-[100px] focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  style={{ background: '#f6f8fa', borderColor: '#d0d7de' }}
                />
              </div>
            )}
            {(modalTarget.action === 'suspend' || modalTarget.action === 'unsuspend') && (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  {modalTarget.action === 'suspend'
                    ? `This will block #{modalTarget.id} from accessing the system. They will be notified.`
                    : `This will restore access for #{modalTarget.id}.`}
                </p>
              </div>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={closeModal}
                className="flex-1 text-sm font-semibold px-4 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition">
                Cancel
              </button>
              <button onClick={handleModalAction} disabled={modalLoading}
                className="flex-1 text-sm font-bold text-white px-4 py-2 rounded-lg transition disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${ORG}, #c44d00)` }}>
                {modalLoading ? <><Loader2 size={14} className="animate-spin" /> Processing...</> : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

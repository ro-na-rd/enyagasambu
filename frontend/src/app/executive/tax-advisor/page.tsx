'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { FileText, CheckCircle, Clock, AlertTriangle, User, Phone, Mail, Send } from '@/lib/icons';

const BRAND = {
  navy: '#0f1e42',
  navyLight: '#1a2d5a',
  navyDark: '#0a1430',
  orange: '#E85D04',
  orangeLight: '#FF8A3D',
  orangeDark: '#c44d00',
};

interface TaxRequest {
  id: number;
  reference: string;
  customer_type: string;
  full_name: string;
  preferred_name: string | null;
  phone: string;
  email: string;
  city: string | null;
  district: string | null;
  comm_method: string | null;
  preferred_language: string | null;
  business_name: string | null;
  taxpayer_id: string | null;
  description: string;
  desired_outcome: string | null;
  background: string | null;
  tax_period: string | null;
  amount_involved: string | null;
  specific_questions: string | null;
  urgency: string;
  status: string;
  assigned_to: number | null;
  created_at: string;
  services: string[];
}

interface TaxStats {
  total: number;
  new: number;
  under_review: number;
  approved: number;
  in_progress: number;
  resolved: number;
  closed: number;
}

export default function TaxAdvisorDashboardPage() {
  const [requests, setRequests] = useState<TaxRequest[]>([]);
  const [stats, setStats] = useState<TaxStats>({
    total: 0, new: 0, under_review: 0, approved: 0, in_progress: 0, resolved: 0, closed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState<Set<number>>(new Set());

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/tax-advisory');
      const list = (data || []) as TaxRequest[];
      setRequests(list);

      const s: TaxStats = {
        total: list.length,
        new: list.filter(r => r.status === 'new').length,
        under_review: list.filter(r => r.status === 'under_review').length,
        approved: list.filter(r => r.status === 'approved').length,
        in_progress: list.filter(r => r.status === 'in_progress').length,
        resolved: list.filter(r => r.status === 'resolved').length,
        closed: list.filter(r => r.status === 'closed').length,
      };
      setStats(s);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to load requests';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchRequests();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchRequests]);

  const updateStatus = async (requestId: number, status: string) => {
    setUpdating(prev => new Set([...prev, requestId]));
    try {
      await api.patch(`/tax-advisory/${requestId}/status`, { status });
      await fetchRequests();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update status';
      setError(msg);
    } finally {
      setUpdating(prev => { const next = new Set(prev); next.delete(requestId); return next; });
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'new': return { bg: 'rgba(15,30,66,0.08)', color: BRAND.navy, border: 'rgba(15,30,66,0.2)' };
      case 'under_review': return { bg: 'rgba(210,153,34,0.08)', color: '#d29922', border: 'rgba(210,153,34,0.2)' };
      case 'approved': return { bg: 'rgba(46,160,67,0.08)', color: '#2ea043', border: 'rgba(46,160,67,0.2)' };
      case 'awaiting_documents': return { bg: 'rgba(232,93,4,0.08)', color: BRAND.orange, border: 'rgba(232,93,4,0.2)' };
      case 'scheduled': return { bg: 'rgba(124,58,237,0.08)', color: '#7c3aed', border: 'rgba(124,58,237,0.2)' };
      case 'in_progress': return { bg: 'rgba(88,166,255,0.08)', color: '#58a6ff', border: 'rgba(88,166,255,0.2)' };
      case 'resolved': return { bg: 'rgba(46,160,67,0.08)', color: '#2ea043', border: 'rgba(46,160,67,0.2)' };
      case 'closed': return { bg: 'rgba(110,119,129,0.08)', color: '#6e7781', border: 'rgba(110,119,129,0.2)' };
      default: return { bg: 'rgba(110,119,129,0.08)', color: '#6e7781', border: 'rgba(110,119,129,0.2)' };
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case 'new': return 'New';
      case 'under_review': return 'Under Review';
      case 'approved': return 'Approved';
      case 'awaiting_documents': return 'Awaiting Documents';
      case 'scheduled': return 'Scheduled';
      case 'in_progress': return 'In Progress';
      case 'resolved': return 'Resolved';
      case 'closed': return 'Closed';
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse max-w-[1400px]">
        <div className="h-12 rounded-2xl" style={{ background: '#ffffff' }} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 rounded-2xl" style={{ background: '#ffffff' }} />)}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="h-64 rounded-2xl lg:col-span-2" style={{ background: '#ffffff' }} />
          <div className="h-64 rounded-2xl" style={{ background: '#ffffff' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-[1400px] animate-fadeInUp">

      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl p-6 lg:p-8"
        style={{ background: `linear-gradient(135deg, ${BRAND.navyDark} 0%, ${BRAND.navy} 50%, #1a2d5a 100%)` }}>
        <div className="absolute top-0 right-0 w-72 h-72 opacity-15"
          style={{ background: `radial-gradient(circle, ${BRAND.orange}, transparent 70%)`, transform: 'translate(30%, -30%)' }} />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <User size={18} style={{ color: BRAND.orange }} />
              <span className="text-xs font-bold tracking-widest uppercase" style={{ color: `${BRAND.orange}bb` }}>Tax Advisory Dashboard</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-white mb-1 tracking-tight">My Assigned Requests</h1>
            <p className="text-sm text-white/40">Tax advisory requests assigned to you for review and resolution.</p>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 backdrop-blur-sm">
            <FileText size={14} className="text-white/50" />
            <span className="text-xs font-medium text-white/60">{stats.total} assigned</span>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl p-4" style={{ background: '#fef2f2', border: '1px solid #fecaca' }}>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Assigned', value: stats.total, icon: <FileText size={18} />, color: BRAND.navy, bg: `${BRAND.navy}08` },
          { label: 'New', value: stats.new, icon: <Clock size={18} />, color: '#f85149', bg: 'rgba(248,81,73,0.08)' },
          { label: 'Approved', value: stats.approved, icon: <Clock size={18} />, color: '#2ea043', bg: 'rgba(46,160,67,0.08)' },
          { label: 'Under Review', value: stats.under_review, icon: <AlertTriangle size={18} />, color: '#d29922', bg: 'rgba(210,153,34,0.08)' },
          { label: 'In Progress', value: stats.in_progress, icon: <Phone size={18} />, color: '#58a6ff', bg: 'rgba(88,166,255,0.08)' },
          { label: 'Resolved', value: stats.resolved, icon: <CheckCircle size={18} />, color: '#2ea043', bg: 'rgba(46,160,67,0.08)' },
        ].map((card) => (
          <div key={card.label}
            className="flex items-center gap-3 p-4 rounded-xl transition-all"
            style={{ background: '#ffffff', border: `1px solid ${card.bg}` }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: card.bg, color: card.color }}>
              {card.icon}
            </div>
            <div className="min-w-0">
              <p className="text-lg font-extrabold text-gray-900">{card.value}</p>
              <p className="text-[11px] text-gray-600 font-medium">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Requests Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">Assigned Requests</h2>
          <p className="text-xs text-gray-500 mt-0.5">You can only view and update requests assigned to you.</p>
        </div>
        {requests.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <FileText size={48} className="text-gray-200 mb-3" />
            <p className="text-sm text-gray-500">No tax advisory requests assigned to you yet.</p>
            <p className="text-[11px] text-gray-400 mt-1">An admin will assign requests to you for review.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b" style={{ borderColor: 'rgba(0,0,0,0.05)' }}>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Reference</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Client</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Type</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Urgency</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Created</th>
                  <th className="px-5 py-3 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => {
                  const style = statusColor(req.status);
                  return (
                    <tr key={req.id} className="border-b last:border-0 hover:bg-gray-50 transition"
                      style={{ borderColor: 'rgba(0,0,0,0.03)' }}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-mono font-bold text-gray-800">{req.reference}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{req.full_name}</p>
                          <p className="text-[11px] text-gray-500">{req.email}</p>
                          <p className="text-[11px] text-gray-500">{req.phone}</p>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-[11px] font-medium text-gray-700 capitalize">{req.customer_type}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-[11px] font-medium"
                          style={{ color: req.urgency === 'urgent' ? '#f85149' : req.urgency === 'one_week' ? '#d29922' : '#6e7781' }}>
                          {req.urgency.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                          style={{ background: style.bg, color: style.color, border: `1px solid ${style.border}` }}>
                          {statusLabel(req.status)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[11px] text-gray-500">
                        {new Date(req.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={req.status}
                            onChange={(e) => updateStatus(req.id, e.target.value)}
                            disabled={updating.has(req.id)}
                            className="text-[11px] px-2 py-1 rounded border border-gray-200 bg-white outline-none focus:border-[#E85D04] transition cursor-pointer"
                            style={{ color: req.status === 'resolved' || req.status === 'closed' ? '#6e7781' : '#1a1a1a' }}>
                            <option value="new">New</option>
                            <option value="under_review">Under Review</option>
                            <option value="approved">Approved</option>
                            <option value="awaiting_documents">Awaiting Documents</option>
                            <option value="scheduled">Scheduled</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                          <Link
                            href={`/executive/tax-advisor/${req.id}`}
                            className="rounded border border-[#0f1e42] px-2 py-1 text-[11px] font-semibold text-[#0f1e42] hover:bg-[#0f1e42] hover:text-white"
                          >
                            Open
                          </Link>
                          {updating.has(req.id) && (
                            <span className="text-[10px] text-gray-400">Saving...</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Send size={16} style={{ color: BRAND.orange }} />
            <h3 className="text-sm font-bold text-gray-900">Contact Client</h3>
          </div>
          <p className="text-xs text-gray-500 mb-4">Reach out to the client using their preferred communication method.</p>
          <div className="space-y-2">
            {requests.slice(0, 3).map((req) => (
              <div key={req.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                <div>
                  <p className="text-xs font-semibold text-gray-800">{req.full_name}</p>
                  <p className="text-[10px] text-gray-500">{req.reference}</p>
                </div>
                <span className="text-[10px] font-medium text-gray-600 capitalize">{req.comm_method || 'phone'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: '#ffffff', border: '1px solid rgba(0,0,0,0.05)' }}>
          <div className="flex items-center gap-2 mb-4">
            <Mail size={16} style={{ color: BRAND.navy }} />
            <h3 className="text-sm font-bold text-gray-900">Your Role</h3>
          </div>
          <p className="text-xs text-gray-500 mb-4">You are a Tax Advisory Client Support Specialist. Admins assign requests to you, and you manage them here.</p>
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
            <p className="text-[11px] text-blue-800 font-medium mb-1">Scope:</p>
            <p className="text-[11px] text-blue-600 leading-relaxed">View, review, and update status of tax advisory requests assigned to you by an admin.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

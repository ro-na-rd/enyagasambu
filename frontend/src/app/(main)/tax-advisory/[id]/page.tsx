'use client';
import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import ExportButtons from '@/components/ExportButtons';

interface TaxRequestDetail {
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
  best_time_contact: string | null;
  business_name: string | null;
  trading_name: string | null;
  taxpayer_id: string | null;
  business_type: string | null;
  industry: string | null;
  business_location: string | null;
  employee_count: number | null;
  financial_year_end: string | null;
  business_start_date: string | null;
  contact_person: string | null;
  contact_person_role: string | null;
  is_authorized: boolean;
  description: string;
  desired_outcome: string | null;
  background: string | null;
  issue_stage: string | null;
  contacted_rra: boolean | null;
  dispute_kind: string | null;
  tax_period: string | null;
  amount_involved: string | null;
  specific_questions: string | null;
  existing_client: boolean | null;
  other_advisor: string | null;
  consent_contact_third_party: boolean;
  has_filing_deadline: boolean;
  filing_deadline: string | null;
  has_rra_notice: boolean;
  notice_received_date: string | null;
  notice_deadline: string | null;
  pending_matter: string | null;
  urgency: string;
  rra_registered: boolean | null;
  has_tin: boolean | null;
  vat_registered: boolean | null;
  paye_registered: boolean | null;
  declarations_current: boolean | null;
  unpaid_taxes: boolean | null;
  has_assessment: boolean | null;
  previous_objection: boolean | null;
  current_advisor: string | null;
  books_available: boolean | null;
  accounting_system: string | null;
  records_available: string[];
  planned_documents: string[];
  consultation_channel: string | null;
  preferred_dates: string | null;
  preferred_time: string | null;
  timezone: string | null;
  meeting_location: string | null;
  accessibility_needs: string | null;
  consent_process: boolean;
  consent_marketing: boolean;
  consent_whatsapp: boolean;
  accuracy_confirmed: boolean;
  status: string;
  assigned_to_name: string | null;
  created_at: string;
  updated_at: string;
  services: string[];
  documents: Array<{
    id: number;
    filename: string;
    mime_type: string;
    size_bytes: number;
    sizeLabel: string;
    mimeType: string;
  }>;
  history: Array<{
    from_status: string | null;
    to_status: string | null;
    note: string | null;
    changed_by: number | null;
    created_at: string;
  }>;
  advisor_notes: Array<{
    id: number;
    body: string;
    created_at: string;
    author_name: string | null;
  }>;
}

type ComplianceField =
  | 'rra_registered'
  | 'has_tin'
  | 'vat_registered'
  | 'paye_registered'
  | 'declarations_current'
  | 'unpaid_taxes';

const COMPLIANCE_FIELDS: Array<[ComplianceField, string]> = [
  ['rra_registered', 'Registered with RRA'],
  ['has_tin', 'Has TIN'],
  ['vat_registered', 'VAT registered'],
  ['paye_registered', 'PAYE registered'],
  ['declarations_current', 'Declarations current'],
  ['unpaid_taxes', 'Unpaid taxes'],
];

const STATUS_STYLE: Record<string, string> = {
  new: 'bg-blue-100 text-blue-700',
  under_review: 'bg-amber-100 text-amber-700',
  approved: 'bg-green-100 text-green-700',
  awaiting_documents: 'bg-orange-100 text-orange-700',
  scheduled: 'bg-purple-100 text-purple-700',
  in_progress: 'bg-cyan-100 text-cyan-700',
  resolved: 'bg-emerald-100 text-emerald-700',
  closed: 'bg-gray-100 text-gray-700',
};

const YES_NO_STYLE: Record<string, string> = {
  true: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
  false: 'bg-gray-50 text-gray-600 border border-gray-100',
};

export default function TaxAdvisoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [id, setId] = useState<string>('');
  const [request, setRequest] = useState<TaxRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('');
  const [message, setMessage] = useState('');

  const fetchRequest = useCallback(async (requestId: string) => {
    if (!requestId) return;
    try {
      const { data } = await api.get(`/tax-advisory/${Number(requestId)}`);
      setError('');
      setRequest(data as TaxRequestDetail);
      setNewStatus(data.status);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to load request.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    params.then((p) => {
      setId(p.id);
    });
  }, [params]);

  useEffect(() => {
    if (!id) return;
    const timer = window.setTimeout(() => {
      void fetchRequest(id);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id, fetchRequest]);

  const updateStatus = async () => {
    if (!request) return;
    setUpdatingStatus(true);
    setError('');
    try {
      await api.patch(`/tax-advisory/${request.id}/status`, { status: newStatus });
      setMessage(`Status updated to ${(newStatus || 'new').replace(/_/g, ' ')}.`);
      await fetchRequest(String(request.id));
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update status.';
      setError(msg);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    setSavingNote(true);
    setError('');
    try {
      const { data } = await api.post(`/tax-advisory/${Number(id)}/notes`, {
        body: noteText.trim(),
      });
      setRequest((prev) =>
        prev ? { ...prev, advisor_notes: [...prev.advisor_notes, data] } : prev
      );
      setNoteText('');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to add note.';
      setError(msg);
    } finally {
      setSavingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-4 animate-pulse">
        <div className="h-12 rounded-2xl mb-4" style={{ background: '#ffffff' }} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl" style={{ background: '#ffffff' }} />
          ))}
        </div>
        <div className="h-64 rounded-2xl mt-4" style={{ background: '#ffffff' }} />
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-4 text-center">
        <p className="text-red-600 font-medium">{error || 'Request not found.'}</p>
        <button
          onClick={() => window.history.back()}
          className="mt-4 rounded-lg bg-[#0f1e42] px-4 py-2 text-sm font-bold text-white"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[#E85D04]">
            Tax Advisory Request
          </p>
          <h1 className="text-2xl font-extrabold text-[#0f1e42]">{request.reference}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {request.full_name} &bull; {request.customer_type} &bull; {new Date(request.created_at).toLocaleDateString()}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <ExportButtons id={request.id} reference={request.reference} />
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Status */}
      <div className="flex items-center gap-4">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[request.status] || STATUS_STYLE.new}`}
        >
          {(request?.status || 'new').replace(/_/g, ' ')}
        </span>
        {request.urgency && (
          <span className="text-xs font-medium" style={{ color: request.urgency === 'urgent' ? '#f85149' : '#6e7781' }}>
            Urgency: {(request.urgency || 'general').replace(/_/g, ' ')}
          </span>
        )}
        <span className="text-xs text-gray-500">Assigned to: {request.assigned_to_name || 'Not assigned'}</span>
      </div>

      {/* Status change dropdown */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <p className="text-xs font-bold text-gray-500 uppercase mb-3">Update status</p>
        <div className="flex items-center gap-3">
          <select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            disabled={updatingStatus}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:border-[#E85D04]"
          >
            <option value="new">New</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="awaiting_documents">Awaiting Documents</option>
            <option value="scheduled">Scheduled</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <button
            onClick={updateStatus}
            disabled={updatingStatus || newStatus === request.status}
            className="rounded-lg bg-[#E85D04] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {updatingStatus ? 'Updating…' : 'Save'}
          </button>
        </div>
      </div>

      {/* Client details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-gray-100 p-5">
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Client information</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Full name</dt>
              <dd className="font-semibold text-gray-900">{request.full_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Preferred name</dt>
              <dd className="text-gray-700">{request.preferred_name || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Phone</dt>
              <dd className="font-semibold text-gray-900">{request.phone}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Email</dt>
              <dd className="text-gray-700">
                <a href={`mailto:${request.email}`} className="text-[#E85D04] hover:underline">{request.email}</a>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">City / district</dt>
              <dd className="text-gray-700">
                {[request.city, request.district].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Preferred contact</dt>
              <dd className="text-gray-700 capitalize">{request.comm_method || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Language</dt>
              <dd className="text-gray-700">{request.preferred_language || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Best time</dt>
              <dd className="text-gray-700">{request.best_time_contact || '—'}</dd>
            </div>
          </dl>
        </div>

        {request.customer_type === 'business' && (
          <div className="rounded-xl border border-gray-100 p-5">
            <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Business information</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Business name</dt>
                <dd className="font-semibold text-gray-900">{request.business_name || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Trading name</dt>
                <dd className="text-gray-700">{request.trading_name || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">TIN</dt>
                <dd className="text-gray-700">{request.taxpayer_id || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Business type</dt>
                <dd className="text-gray-700 capitalize">{request.business_type || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Industry</dt>
                <dd className="text-gray-700">{request.industry || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Employees</dt>
                <dd className="text-gray-700">{request.employee_count || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Contact person</dt>
                <dd className="text-gray-700">{request.contact_person || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Authorized</dt>
                <dd className={`font-semibold ${request.is_authorized ? 'text-emerald-700' : 'text-gray-700'}`}>
                  {request.is_authorized ? 'Yes' : 'No'}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      {/* Tax matter */}
      <div className="rounded-xl border border-gray-100 p-5">
        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Tax service and matter</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Services</p>
            <p className="text-sm text-gray-700">{(request?.services ?? []).map((s) => (typeof s === 'string' ? s : String((s as { service?: string })?.service || ''))).map((s) => String(s || '').replace(/_/g, ' ')).join(', ') || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Tax period</p>
            <p className="text-sm text-gray-700">{request.tax_period || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Amount involved</p>
            <p className="text-sm text-gray-700">{request.amount_involved ? `RWF ${request.amount_involved}` : '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Issue stage</p>
            <p className="text-sm text-gray-700 capitalize">{request.issue_stage || '—'}</p>
          </div>
        </div>
        <div className="mb-4">
          <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Description</p>
          <p className="text-sm text-gray-700 whitespace-pre-line">{request.description}</p>
        </div>
        {request.background && (
          <div className="mb-4">
            <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Background</p>
            <p className="text-sm text-gray-700 whitespace-pre-line">{request.background}</p>
          </div>
        )}
        {request.specific_questions && (
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Specific questions</p>
            <p className="text-sm text-gray-700 whitespace-pre-line">{request.specific_questions}</p>
          </div>
        )}
      </div>

      {/* Compliance status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {COMPLIANCE_FIELDS.map(([key, label]) => {
          const val = request[key];
          return (
            <div key={key} className="rounded-lg p-3 text-center border" style={{ borderColor: YES_NO_STYLE[String(val ? true : false)].replace('bg-', 'border-') }}>
              <p className="text-[10px] font-bold text-gray-500 uppercase">{label}</p>
              <span className={`text-xs font-bold ${YES_NO_STYLE[String(val ? true : false)]}`}>{val ? 'Yes' : 'No'}</span>
            </div>
          );
        })}
      </div>

      {/* Documents */}
      <div className="rounded-xl border border-gray-100 p-5">
        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Documents ({request.documents?.length || 0})</h3>
        {(request.documents?.length || 0) === 0 ? (
          <p className="text-sm text-gray-500">No documents uploaded.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {request.documents?.map((d) => (
              <li key={d.id} className="flex items-center justify-between p-2 rounded bg-gray-50">
                <span className="text-gray-700">{d.filename}</span>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-gray-500">{d.sizeLabel} &bull; {d.mimeType}</span>
                  <a
                    href={`/api/tax-advisory/${request.id}/documents/${d.id}`}
                    className="text-[11px] font-semibold text-[#E85D04] hover:underline"
                  >
                    Download
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Advisor notes (internal) */}
      <div className="rounded-xl border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase">Advisor notes (internal)</h3>
        </div>
        {(request.advisor_notes?.length || 0) === 0 ? (
          <p className="text-sm text-gray-500 italic">No notes recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {request.advisor_notes.map((note) => (
              <li key={note.id} className="p-3 rounded bg-blue-50 border border-blue-100">
                <p className="text-xs font-bold text-blue-800 mb-1">{note.author_name}</p>
                <p className="text-[10px] text-blue-600">{note.body}</p>
                <p className="text-[9px] text-gray-500 mt-1">{new Date(note.created_at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add an internal note…"
            rows={3}
            className="w-full rounded-lg border border-gray-200 p-3 text-sm focus:outline-none focus:border-[#E85D04]"
          />
          <button
            onClick={addNote}
            disabled={savingNote || !noteText.trim()}
            className="mt-2 rounded-lg bg-[#E85D04] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {savingNote ? 'Saving…' : 'Add note'}
          </button>
        </div>
      </div>

      {/* Status history */}
      <div className="rounded-xl border border-gray-100 p-5">
        <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Status history</h3>
        {(request.history?.length || 0) === 0 ? (
          <p className="text-sm text-gray-500">No history recorded.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {request.history?.map((h) => (
              <li key={h.created_at} className="flex items-center justify-between p-2 rounded bg-gray-50">
                <span className="text-gray-700">
                  {new Date(h.created_at).toLocaleString()}
                </span>
                <span className="text-[10px] text-gray-500">
                  {(h.from_status || 'new').replace(/_/g, ' ')} &rarr; {(h.to_status || '').replace(/_/g, ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

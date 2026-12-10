'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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
  other_service: string | null;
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
  records_available: string[] | string | null;
  planned_documents: string[] | string | null;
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
  consent_at: string | null;
  status: string;
  assigned_to_name: string | null;
  approved_at: string | null;
  approved_by_name: string | null;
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
    changed_by_name: string | null;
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
  | 'unpaid_taxes'
  | 'has_assessment'
  | 'previous_objection'
  | 'books_available';

const COMPLIANCE_FIELDS: Array<[ComplianceField, string]> = [
  ['rra_registered', 'Registered with RRA'],
  ['has_tin', 'Has TIN'],
  ['vat_registered', 'VAT registered'],
  ['paye_registered', 'PAYE registered'],
  ['declarations_current', 'Declarations current'],
  ['unpaid_taxes', 'Unpaid taxes'],
  ['has_assessment', 'Received tax assessment'],
  ['previous_objection', 'Objection filed before'],
  ['books_available', 'Books and records available'],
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

function label(value: string | null | undefined): string {
  if (!value) return '—';
  return value.replace(/_/g, ' ');
}

function listLabel(values: string[] | string | null | undefined): string {
  if (!values) return '—';
  let items: unknown = values;
  // Older API builds returned these JSON columns as raw strings.
  if (typeof items === 'string') {
    try {
      const parsed = JSON.parse(items);
      items = Array.isArray(parsed) ? parsed : [items];
    } catch {
      items = [items];
    }
  }
  if (!Array.isArray(items) || items.length === 0) return '—';
  return items.map((item) => label(String(item))).join(', ');
}

function dateLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

function dateTimeLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function YesNo({ value }: { value: boolean | null | undefined }) {
  if (value === null || value === undefined) {
    return (
      <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500">
        Not answered
      </span>
    );
  }
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        value ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {value ? 'Yes' : 'No'}
    </span>
  );
}

function Row({ label: rowLabel, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-gray-500">{rowLabel}</dt>
      <dd className="text-right font-medium text-gray-900">{children}</dd>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5">
      <h2 className="mb-3 text-xs font-bold uppercase text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

export default function TaxAdvisoryRequestDetail({
  id,
  backHref,
  backLabel,
}: {
  id: number;
  backHref: string;
  backLabel: string;
}) {
  const [request, setRequest] = useState<TaxRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('');
  const [message, setMessage] = useState('');

  const fetchRequest = useCallback(async () => {
    if (!Number.isInteger(id) || id <= 0) {
      setError('Invalid request.');
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get(`/tax-advisory/${id}`);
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
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchRequest();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchRequest]);

  const updateStatus = async () => {
    if (!request) return;
    setUpdatingStatus(true);
    setError('');
    try {
      await api.patch(`/tax-advisory/${request.id}/status`, { status: newStatus });
      setMessage(`Status updated to ${(newStatus || 'new').replace(/_/g, ' ')}.`);
      await fetchRequest();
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
    if (!request || !noteText.trim()) return;
    setSavingNote(true);
    setError('');
    try {
      const { data } = await api.post(`/tax-advisory/${request.id}/notes`, {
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
      <div className="mx-auto max-w-4xl space-y-4 animate-pulse">
        <div className="h-12 rounded-2xl" style={{ background: '#ffffff' }} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl" style={{ background: '#ffffff' }} />
          ))}
        </div>
        <div className="h-64 rounded-2xl" style={{ background: '#ffffff' }} />
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 text-center">
        <p className="font-medium text-red-600">{error || 'Request not found.'}</p>
        <Link
          href={backHref}
          className="inline-flex rounded-lg bg-[#0f1e42] px-4 py-2 text-sm font-bold text-white"
        >
          {backLabel}
        </Link>
      </div>
    );
  }

  const hasBusinessDetails = request.customer_type === 'business';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href={backHref} className="text-xs font-semibold text-[#E85D04] hover:underline">
          &larr; {backLabel}
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#E85D04]">
            Tax Advisory Request
          </p>
          <h1 className="text-2xl font-extrabold text-[#0f1e42]">{request.reference}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {request.full_name} &bull; {label(request.customer_type)} &bull;{' '}
            {dateLabel(request.created_at)}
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

      <div className="flex flex-wrap items-center gap-4">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
            STATUS_STYLE[request.status] || STATUS_STYLE.new
          }`}
        >
          {label(request.status)}
        </span>
        <span
          className="text-xs font-medium"
          style={{ color: request.urgency === 'urgent' ? '#f85149' : '#6e7781' }}
        >
          Urgency: {label(request.urgency || 'general')}
        </span>
        <span className="text-xs text-gray-500">
          Assigned to: {request.assigned_to_name || 'Not assigned'}
        </span>
        {request.approved_at && (
          <span className="text-xs text-gray-500">
            Approved {dateTimeLabel(request.approved_at)}
            {request.approved_by_name ? ` by ${request.approved_by_name}` : ''}
          </span>
        )}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <p className="mb-3 text-xs font-bold uppercase text-gray-500">Update status</p>
        <div className="flex items-center gap-3">
          <select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            disabled={updatingStatus}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 focus:border-[#E85D04] focus:outline-none"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Client information">
          <dl className="space-y-3 text-sm">
            <Row label="Full name">{request.full_name}</Row>
            <Row label="Preferred name">{request.preferred_name || '—'}</Row>
            <Row label="Phone">{request.phone}</Row>
            <Row label="Email">
              <a href={`mailto:${request.email}`} className="text-[#E85D04] hover:underline">
                {request.email}
              </a>
            </Row>
            <Row label="City / district">
              {[request.city, request.district].filter(Boolean).join(', ') || '—'}
            </Row>
            <Row label="Preferred contact">{label(request.comm_method)}</Row>
            <Row label="Preferred language">{label(request.preferred_language)}</Row>
            <Row label="Best time to contact">{request.best_time_contact || '—'}</Row>
          </dl>
        </Card>

        {hasBusinessDetails && (
          <Card title="Business information">
            <dl className="space-y-3 text-sm">
              <Row label="Business name">{request.business_name || '—'}</Row>
              <Row label="Trading name">{request.trading_name || '—'}</Row>
              <Row label="TIN">{request.taxpayer_id || '—'}</Row>
              <Row label="Business type">{label(request.business_type)}</Row>
              <Row label="Industry">{request.industry || '—'}</Row>
              <Row label="Business location">{request.business_location || '—'}</Row>
              <Row label="Employees">{request.employee_count ?? '—'}</Row>
              <Row label="Financial year-end">{request.financial_year_end || '—'}</Row>
              <Row label="Business start date">{dateLabel(request.business_start_date)}</Row>
              <Row label="Contact person">{request.contact_person || '—'}</Row>
              <Row label="Contact person role">{request.contact_person_role || '—'}</Row>
              <Row label="Authorized to act">
                <YesNo value={request.is_authorized} />
              </Row>
            </dl>
          </Card>
        )}
      </div>

      <Card title="Tax service and matter">
        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Services</p>
            <p className="text-sm text-gray-700">{listLabel(request.services)}</p>
            {request.services?.includes('other') && request.other_service && (
              <p className="mt-1 text-xs text-gray-500">Other: {request.other_service}</p>
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Tax period</p>
            <p className="text-sm text-gray-700">{request.tax_period || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Amount involved</p>
            <p className="text-sm text-gray-700">
              {request.amount_involved ? `RWF ${request.amount_involved}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Issue stage</p>
            <p className="text-sm capitalize text-gray-700">{label(request.issue_stage)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Contacted RRA before</p>
            <YesNo value={request.contacted_rra} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Dispute / penalty / audit</p>
            <p className="text-sm capitalize text-gray-700">{label(request.dispute_kind)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Pending matter</p>
            <p className="text-sm capitalize text-gray-700">{label(request.pending_matter)}</p>
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Description</p>
            <p className="whitespace-pre-line text-sm text-gray-700">{request.description}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Desired outcome</p>
            <p className="whitespace-pre-line text-sm text-gray-700">
              {request.desired_outcome || '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Background</p>
            <p className="whitespace-pre-line text-sm text-gray-700">{request.background || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-gray-400">Specific questions</p>
            <p className="whitespace-pre-line text-sm text-gray-700">
              {request.specific_questions || '—'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="RRA notices and deadlines">
          <dl className="space-y-3 text-sm">
            <Row label="Has RRA notice">
              <YesNo value={request.has_rra_notice} />
            </Row>
            <Row label="Notice received">{dateLabel(request.notice_received_date)}</Row>
            <Row label="Response deadline">{dateLabel(request.notice_deadline)}</Row>
            <Row label="Has filing deadline">
              <YesNo value={request.has_filing_deadline} />
            </Row>
            <Row label="Filing deadline">{dateLabel(request.filing_deadline)}</Row>
          </dl>
        </Card>

        <Card title="Conflict check">
          <dl className="space-y-3 text-sm">
            <Row label="Existing client">
              <YesNo value={request.existing_client} />
            </Row>
            <Row label="Other adviser involved">{request.other_advisor || '—'}</Row>
            <Row label="May contact third parties">
              <YesNo value={request.consent_contact_third_party} />
            </Row>
          </dl>
        </Card>
      </div>

      <Card title="Tax and compliance status">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {COMPLIANCE_FIELDS.map(([key, fieldLabel]) => (
            <div key={key} className="rounded-lg border border-gray-100 p-3 text-center">
              <p className="mb-1 text-[10px] font-bold uppercase text-gray-500">{fieldLabel}</p>
              <YesNo value={request[key]} />
            </div>
          ))}
        </div>
        <dl className="space-y-3 text-sm">
          <Row label="Current accounting / tax handler">
            {request.current_advisor || '—'}
          </Row>
          <Row label="Accounting system">{request.accounting_system || '—'}</Row>
        </dl>
      </Card>

      <Card title="Records and documents">
        <dl className="space-y-3 text-sm">
          <Row label="Records available">{listLabel(request.records_available)}</Row>
          <Row label="Documents planned">{listLabel(request.planned_documents)}</Row>
        </dl>
        <div className="mt-4 border-t border-gray-100 pt-4">
          <p className="mb-2 text-[11px] font-bold uppercase text-gray-500">
            Uploaded documents ({request.documents?.length || 0})
          </p>
          {(request.documents?.length || 0) === 0 ? (
            <p className="text-sm text-gray-500">No documents uploaded.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {request.documents?.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between rounded bg-gray-50 p-2"
                >
                  <span className="text-gray-700">{doc.filename}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-gray-500">
                      {doc.sizeLabel} &bull; {doc.mimeType}
                    </span>
                    <a
                      href={`/api/tax-advisory/${request.id}/documents/${doc.id}`}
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
      </Card>

      <Card title="Consultation preferences">
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <Row label="Channel">{label(request.consultation_channel)}</Row>
          <Row label="Preferred dates">{request.preferred_dates || '—'}</Row>
          <Row label="Preferred time">{request.preferred_time || '—'}</Row>
          <Row label="Time zone">{request.timezone || '—'}</Row>
          <Row label="Meeting location">{request.meeting_location || '—'}</Row>
          <Row label="Accessibility needs">{request.accessibility_needs || '—'}</Row>
        </dl>
      </Card>

      <Card title="Consent and declarations">
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <Row label="Consent to process">
            <YesNo value={request.consent_process} />
          </Row>
          <Row label="Consent given at">{dateTimeLabel(request.consent_at)}</Row>
          <Row label="Accuracy confirmed">
            <YesNo value={request.accuracy_confirmed} />
          </Row>
          <Row label="WhatsApp contact">
            <YesNo value={request.consent_whatsapp} />
          </Row>
          <Row label="Marketing consent">
            <YesNo value={request.consent_marketing} />
          </Row>
        </dl>
      </Card>

      <Card title="Advisor notes (internal)">
        {(request.advisor_notes?.length || 0) === 0 ? (
          <p className="text-sm italic text-gray-500">No notes recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {request.advisor_notes.map((note) => (
              <li key={note.id} className="rounded border border-blue-100 bg-blue-50 p-3">
                <p className="mb-1 text-xs font-bold text-blue-800">{note.author_name}</p>
                <p className="text-[11px] text-blue-700">{note.body}</p>
                <p className="mt-1 text-[9px] text-gray-500">
                  {dateTimeLabel(note.created_at)}
                </p>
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
            className="w-full rounded-lg border border-gray-200 p-3 text-sm focus:border-[#E85D04] focus:outline-none"
          />
          <button
            onClick={addNote}
            disabled={savingNote || !noteText.trim()}
            className="mt-2 rounded-lg bg-[#E85D04] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {savingNote ? 'Saving…' : 'Add note'}
          </button>
        </div>
      </Card>

      <Card title="Status history">
        {(request.history?.length || 0) === 0 ? (
          <p className="text-sm text-gray-500">No history recorded.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {request.history?.map((entry) => (
              <li
                key={`${entry.created_at}-${entry.to_status}`}
                className="rounded bg-gray-50 p-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-700">{dateTimeLabel(entry.created_at)}</span>
                  <span className="text-[10px] text-gray-500">
                    {label(entry.from_status || 'new')} &rarr; {label(entry.to_status)}
                  </span>
                </div>
                {entry.note && <p className="mt-1 text-[10px] text-gray-500">{entry.note}</p>}
                <p className="mt-1 text-[9px] text-gray-400">
                  By {entry.changed_by_name || 'system'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

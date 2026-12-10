const { clean, label } = require('./sanitize');

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// mysql2 hands DATE/TIMESTAMP columns back as Date objects built from the
// stored wall clock, so local components reproduce the record exactly. Going
// through toISOString() shifted every date by the server's UTC offset, which
// turned 2019-03-01 into "2019-02-28 22:00" in exported documents.
const fmtDate = (value) => {
  if (!value) return '-';
  if (typeof value === 'string' && DATE_ONLY.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return ymd(d);
};

const fmtDateTime = (value) => {
  if (!value) return '-';
  if (typeof value === 'string') {
    if (DATE_ONLY.test(value)) return value;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    // Explicitly zoned ISO strings are already unambiguous; keep them in UTC.
    return value.includes('T') ? parsed.toISOString().slice(0, 16).replace('T', ' ') : `${ymd(parsed)} ${hhmm(parsed)}`;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${ymd(d)} ${hhmm(d)}`;
};

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through to comma splitting
    }
    return value.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return [];
};

const yesNo = (value) => (value === null || value === undefined ? '-' : value ? 'Yes' : 'No');

/**
 * Build the exported document sections.
 *
 * The export is the client's own submission: only answers the client gave in
 * the intake form are included. Internal handling data (status, assignment,
 * approvals, status history, advisor notes) is deliberately excluded.
 *
 * `context` carries the people/company details printed on the document:
 *   { advisor: { name, email, phone }, org: { phone, email } }
 */
function buildSections(r, context = {}) {
  const services = asArray(r.services);
  const advisor = context.advisor || {};
  const org = context.org || {};

  const sections = [
    {
      title: 'Client details',
      rows: [
        ['Full name', r.full_name],
        ['Preferred name', r.preferred_name || '-'],
        ['Phone', r.phone],
        ['Email', r.email],
        ['City', r.city || '-'],
        ['District', r.district || '-'],
        ['Preferred contact method', label(r.comm_method || '')],
        ['Preferred language', label(r.preferred_language || '')],
        ['Best time to contact', r.best_time_contact || '-'],
        ['Customer type', label(r.customer_type)],
        ['Urgency', label(r.urgency || 'general')],
        ['Submitted', fmtDateTime(r.created_at)],
      ],
    },
  ];

  // Business details (only for business customers)
  if (r.customer_type === 'business') {
    sections.push({
      title: 'Business details',
      rows: [
        ['Registered business name', r.business_name || '-'],
        ['Trading name / DBA', r.trading_name || '-'],
        ['Taxpayer ID (TIN)', r.taxpayer_id || '-'],
        ['Business type', label(r.business_type || '')],
        ['Industry', r.industry || '-'],
        ['Business location', r.business_location || '-'],
        ['Employees', r.employee_count || '-'],
        ['Financial year-end', r.financial_year_end || '-'],
        ['Business start date', fmtDate(r.business_start_date)],
        ['Contact person', r.contact_person || '-'],
        ['Contact person role', r.contact_person_role || '-'],
        ['Authorized to act', yesNo(r.is_authorized)],
      ],
    });
  }

  const serviceRows = [
    ['Services requested', services.map(label).join(', ') || '-'],
  ];
  if (services.includes('other')) {
    serviceRows.push(['Other service description', r.other_service || '-']);
  }

  sections.push(
    {
      title: 'Tax service and matter',
      rows: [
        ...serviceRows,
        ['Tax period / financial year', r.tax_period || '-'],
        ['Approximate amount involved (RWF)', r.amount_involved || '-'],
        ['Issue stage', label(r.issue_stage || '')],
        ['Have you contacted RRA?', yesNo(r.contacted_rra)],
        ['Dispute / penalty / audit', label(r.dispute_kind || 'none')],
        ['Pending matter', label(r.pending_matter || 'none')],
        ['Desired outcome', r.desired_outcome || '-'],
        ['Description', r.description || '-'],
        ['Background / events so far', r.background || '-'],
        ['Specific questions for adviser', r.specific_questions || '-'],
      ],
    },
    {
      title: 'Conflict check',
      rows: [
        ['Existing client?', yesNo(r.existing_client)],
        ['Other adviser involved', r.other_advisor || '-'],
        ['Consent to contact third parties?', yesNo(r.consent_contact_third_party)],
      ],
    },
    {
      title: 'RRA notices and deadlines',
      rows: [
        ['Has RRA notice?', yesNo(r.has_rra_notice)],
        ['Notice received date', fmtDate(r.notice_received_date)],
        ['Response deadline', fmtDate(r.notice_deadline)],
        ['Filing deadline?', yesNo(r.has_filing_deadline)],
        ['Filing deadline date', fmtDate(r.filing_deadline)],
      ],
    },
    {
      title: 'Tax and compliance status',
      rows: [
        ['Registered with RRA?', yesNo(r.rra_registered)],
        ['Has TIN?', yesNo(r.has_tin)],
        ['VAT registered?', yesNo(r.vat_registered)],
        ['PAYE registered (employer)?', yesNo(r.paye_registered)],
        ['Declarations up to date?', yesNo(r.declarations_current)],
        ['Unpaid taxes or penalties?', yesNo(r.unpaid_taxes)],
        ['Received tax assessment?', yesNo(r.has_assessment)],
        ['Filed objection or appeal before?', yesNo(r.previous_objection)],
        ['Books and records available?', yesNo(r.books_available)],
        ['Current accounting / tax handler', r.current_advisor || '-'],
        ['Accounting system', r.accounting_system || '-'],
      ],
    },
    {
      title: 'Consultation preferences',
      rows: [
        ['Consultation channel', label(r.consultation_channel || '')],
        ['Preferred dates', r.preferred_dates || '-'],
        ['Preferred time', r.preferred_time || '-'],
        ['Time zone', r.timezone || '-'],
        ['Meeting location', r.meeting_location || '-'],
        ['Accessibility / language needs', r.accessibility_needs || '-'],
      ],
    },
    {
      title: 'Records and documents',
      rows: [
        ['Records available', asArray(r.records_available).map(label).join(', ') || '-'],
        ['Documents planned', asArray(r.planned_documents).map(label).join(', ') || '-'],
        ['Uploaded documents', (r.documents || []).length
          ? r.documents.map(d => `${d.filename} (${d.sizeLabel || `${d.size_bytes} bytes`}, ${d.mimeType || d.mime_type})`).join('; ')
          : 'None uploaded'],
      ],
    },
    {
      title: 'Consent and declarations',
      rows: [
        ['Consent to process?', yesNo(r.consent_process)],
        ['Consent given at', fmtDateTime(r.consent_at)],
        ['Accuracy confirmed?', yesNo(r.accuracy_confirmed)],
        ['WhatsApp contact?', yesNo(r.consent_whatsapp)],
        ['Marketing consent?', yesNo(r.consent_marketing)],
        ['Privacy policy version', r.consent_policy_version || '-'],
      ],
    },
    {
      title: 'Your tax adviser',
      rows: [
        ['Name', advisor.name || 'To be assigned'],
        ['Email', advisor.email || '-'],
        ['Phone', advisor.phone || '-'],
      ],
    },
    {
      title: 'E-Nyagasambu',
      rows: [
        ['Phone', org.phone || '-'],
        ['Email', org.email || '-'],
        ['Website', org.website || '-'],
      ],
    },
  );

  return sections.map(s => ({
    ...s,
    rows: s.rows.map(([k, v]) => [clean(k), clean(v)]),
  }));
}

module.exports = { buildSections, fmtDate, fmtDateTime };

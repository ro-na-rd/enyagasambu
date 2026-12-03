const { clean, label } = require('./sanitize');

const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 16).replace('T', ' ') : '-');

function buildSections(r) {
  const sections = [
    {
      title: 'Request summary',
      rows: [
        ['Reference', r.reference],
        ['Status', label(r.status)],
        ['Submitted', fmt(r.created_at)],
        ['Assigned advisor', r.assigned_to_name || '-'],
        ['Customer type', label(r.customer_type)],
        ['Urgency', label(r.urgency || 'general')],
      ],
    },
    {
      title: 'Client details',
      rows: [
        ['Full name', r.full_name],
        ['Preferred name', r.preferred_name || '-'],
        ['Phone', r.phone],
        ['Email', r.email],
        ['City / district', [r.city, r.district].filter(Boolean).join(', ') || '-'],
        ['Preferred contact', label(r.comm_method || '')],
        ['Preferred language', r.preferred_language || '-'],
        ['Best time to contact', r.best_time_contact || '-'],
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
        ['Business start date', fmt(r.business_start_date)],
        ['Contact person', r.contact_person || '-'],
        ['Contact person role', r.contact_person_role || '-'],
        ['Authorized to act', r.is_authorized ? 'Yes' : 'No'],
      ],
    });
  }

  sections.push(
    {
      title: 'Tax service and matter',
      rows: [
        ['Services requested', (r.services || []).map(label).join(', ') || '-'],
        ['Tax period / financial year', r.tax_period || '-'],
        ['Approximate amount involved (RWF)', r.amount_involved || '-'],
        ['Issue stage', label(r.issue_stage || '')],
        ['Have you contacted RRA?', r.contacted_rra ? 'Yes' : 'No'],
        ['Dispute / penalty / audit', label(r.dispute_kind || 'none')],
        ['Pending matter', label(r.pending_matter || 'none')],
        ['Desired outcome', r.desired_outcome || '-'],
        ['Description', r.description || '-'],
        ['Background / events so far', r.background || '-'],
        ['Specific questions for adviser', r.specific_questions || '-'],
      ],
    },
    {
      title: 'RRA notices and deadlines',
      rows: [
        ['Has RRA notice?', r.has_rra_notice ? 'Yes' : 'No'],
        ['Notice received date', fmt(r.notice_received_date)],
        ['Response deadline', fmt(r.notice_deadline)],
        ['Filing deadline?', r.has_filing_deadline ? 'Yes' : 'No'],
        ['Filing deadline date', fmt(r.filing_deadline)],
      ],
    },
    {
      title: 'Tax and compliance status',
      rows: [
        ['Registered with RRA?', r.rra_registered ? 'Yes' : 'No'],
        ['Has TIN?', r.has_tin ? 'Yes' : 'No'],
        ['VAT registered?', r.vat_registered ? 'Yes' : 'No'],
        ['PAYE registered (employer)?', r.paye_registered ? 'Yes' : 'No'],
        ['Declarations up to date?', r.declarations_current ? 'Yes' : 'No'],
        ['Unpaid taxes or penalties?', r.unpaid_taxes ? 'Yes' : 'No'],
        ['Received tax assessment?', r.has_assessment ? 'Yes' : 'No'],
        ['Filed objection or appeal before?', r.previous_objection ? 'Yes' : 'No'],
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
        ['Records available', (r.records_available || []).map(label).join(', ') || '-'],
        ['Documents planned', (r.planned_documents || []).map(label).join(', ') || '-'],
        ['Uploaded documents', (r.documents || []).length
          ? r.documents.map(d => `${d.filename} (${d.sizeLabel || d.size_bytes} bytes, ${d.mimeType || d.mime_type})`).join('; ')
          : 'None uploaded'],
      ],
    },
    {
      title: 'Consent and declarations',
      rows: [
        ['Consent to process?', r.consent_process ? 'Yes' : 'No'],
        ['Consent given at', fmt(r.consent_at)],
        ['Accuracy confirmed?', r.accuracy_confirmed ? 'Yes' : 'No'],
        ['WhatsApp contact?', r.consent_whatsapp ? 'Yes' : 'No'],
        ['Marketing consent?', r.consent_marketing ? 'Yes' : 'No'],
      ],
    },
    {
      title: 'Status history',
      rows: (r.history || []).length
        ? r.history.map(h => [fmt(h.created_at || h.at), `${label(h.from_status || h.from || 'new')} \u2192 ${label(h.to_status || h.to)}`])
        : [['History', 'No changes recorded']],
    },
  );

  // Advisor notes (internal)
  const notes = (r.advisor_notes || []).map(n => [`${n.author_name} \u00b7 ${fmt(n.created_at)}`, n.body]);
  sections.push({
    title: 'Advisor notes (internal)',
    rows: notes.length ? notes : [['Notes', '(none recorded)']],
    blankLines: 8,
  });

  return sections.map(s => ({
    ...s,
    rows: s.rows.map(([k, v]) => [clean(k), clean(v)]),
  }));
}

module.exports = { buildSections };

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSections } = require('../src/exports/buildSections');
const { buildPdf } = require('../src/exports/pdfExport');
const { buildDocx } = require('../src/exports/docxExport');
const { getOrgDetails, getLogoJpeg } = require('../src/exports/branding');

function sampleAdvisor() {
  return { name: 'tax_advisor_01', email: 'tax.advisor@enyagasambu.rw', phone: '+250 788 000 111' };
}

function sampleRequest() {
  return {
    id: 42,
    reference: 'TAX-2026-000042',
    status: 'approved',
    customer_type: 'business',
    full_name: 'Aline Uwase',
    preferred_name: 'Aline',
    phone: '+250 788 123 456',
    email: 'aline@example.com',
    city: 'Kigali',
    district: 'Kicukiro',
    comm_method: 'whatsapp',
    preferred_language: 'en',
    best_time_contact: 'Weekday mornings',
    business_name: 'Uwase Trading Ltd',
    trading_name: 'Uwase Store',
    taxpayer_id: 'TIN-123',
    business_type: 'company',
    industry: 'Retail',
    business_location: 'Nyarugenge',
    employee_count: 12,
    financial_year_end: '31 December',
    business_start_date: '2020-01-15',
    contact_person: 'Aline Uwase',
    contact_person_role: 'Director',
    is_authorized: true,
    services: ['vat', 'other'],
    other_service: 'Tax health check',
    tax_period: 'FY2025',
    amount_involved: '2,500,000',
    issue_stage: 'ongoing',
    contacted_rra: true,
    dispute_kind: 'audit',
    pending_matter: 'audit',
    desired_outcome: 'Clear the audit',
    description: 'VAT return help for the last quarter of the year.',
    background: 'RRA raised queries in November.',
    specific_questions: 'Can we settle in instalments?',
    existing_client: false,
    other_advisor: 'KPMG',
    consent_contact_third_party: true,
    has_rra_notice: true,
    notice_received_date: '2026-11-01',
    notice_deadline: '2026-12-01',
    has_filing_deadline: true,
    filing_deadline: '2026-12-15',
    rra_registered: true,
    has_tin: true,
    vat_registered: true,
    paye_registered: true,
    declarations_current: false,
    unpaid_taxes: true,
    has_assessment: true,
    previous_objection: false,
    books_available: true,
    current_advisor: 'In-house',
    accounting_system: 'QuickBooks',
    records_available: ['sales_invoices', 'bank_statements'],
    planned_documents: ['ledger', 'contracts'],
    documents: [{
      filename: 'vat-return.pdf',
      mime_type: 'application/pdf',
      mimeType: 'application/pdf',
      size_bytes: 2048,
      sizeLabel: '2.0 KB',
    }],
    consultation_channel: 'video',
    preferred_dates: '15-17 October 2026',
    preferred_time: '09:00-12:00',
    timezone: 'CAT (UTC+2)',
    meeting_location: 'Kigali office',
    accessibility_needs: 'Kinyarwanda interpretation',
    consent_process: true,
    accuracy_confirmed: true,
    consent_whatsapp: true,
    consent_marketing: false,
    consent_policy_version: 'v1.0',
    consent_at: '2026-11-20T10:00:00.000Z',
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-21T09:30:00.000Z',
    approved_at: '2026-11-21T09:30:00.000Z',
    approved_by_name: 'Admin User',
    assigned_to_name: 'Tax Specialist',
    history: [
      { from_status: null, to_status: 'new', note: null, created_at: '2026-11-20T10:00:00.000Z' },
      { from_status: 'new', to_status: 'approved', note: 'Assigned', created_at: '2026-11-21T09:30:00.000Z' },
    ],
    advisor_notes: [
      { id: 1, body: 'Called the client.', created_at: '2026-11-21T10:00:00.000Z', author_name: 'Tax Specialist' },
    ],
  };
}

function sectionRows(sections) {
  return new Map(sections.flatMap((s) => s.rows));
}

test('export sections include every field captured by the intake form', () => {
  const rows = sectionRows(buildSections(sampleRequest()));

  assert.equal(rows.get('Other service description'), 'Tax health check');
  assert.equal(rows.get('Existing client?'), 'No');
  assert.equal(rows.get('Other adviser involved'), 'KPMG');
  assert.equal(rows.get('Consent to contact third parties?'), 'Yes');
  assert.equal(rows.get('Books and records available?'), 'Yes');
  assert.equal(rows.get('Current accounting / tax handler'), 'In-house');
  assert.equal(rows.get('Accounting system'), 'QuickBooks');
  assert.equal(rows.get('Accuracy confirmed?'), 'Yes');
  assert.equal(rows.get('Notice received date'), '2026-11-01');
  assert.equal(rows.get('Filing deadline date'), '2026-12-15');
  assert.equal(rows.get('Submitted'), '2026-11-20 10:00');
  assert.equal(rows.get('Preferred contact method'), 'Whatsapp');
});

test('export prints the assigned adviser and E-Nyagasambu contact details', () => {
  const context = { advisor: sampleAdvisor(), org: getOrgDetails() };
  const sections = buildSections(sampleRequest(), context);

  const advisorRows = new Map(sections.find((section) => section.title === 'Your tax adviser').rows);
  assert.equal(advisorRows.get('Name'), 'tax_advisor_01');
  assert.equal(advisorRows.get('Email'), 'tax.advisor@enyagasambu.rw');
  assert.equal(advisorRows.get('Phone'), '+250 788 000 111');

  const orgRows = new Map(sections.find((section) => section.title === 'E-Nyagasambu').rows);
  assert.equal(orgRows.get('Phone'), '+250 781 687 719');
  assert.equal(orgRows.get('Email'), 'support@enyagasambu.rw');
  assert.equal(orgRows.get('Website'), 'www.enyagasambu.rw');
});

test('export leaves out internal handling data', () => {
  const sections = buildSections(sampleRequest(), { advisor: sampleAdvisor(), org: getOrgDetails() });
  const rows = sectionRows(sections);

  for (const internal of ['Status', 'Assigned to', 'Approved by', 'Approved at', 'Generated by', 'Status history', 'Advisor notes']) {
    assert.equal(rows.has(internal), false, `${internal} must not be exported`);
  }
  assert.equal(rows.has('Changed by'), false);
  assert.equal(sections.some((section) => /history|notes/i.test(section.title)), false);
});

test('date and timestamp fields are exported as stored, not shifted by the server timezone', () => {
  const request = sampleRequest();
  // What mysql2 actually returns: Date objects built from the stored wall clock
  // (local midnight for DATE columns), regardless of the server's UTC offset.
  request.business_start_date = new Date(2019, 2, 1);
  request.notice_received_date = new Date(2026, 10, 10);
  request.notice_deadline = new Date(2026, 11, 15);
  request.filing_deadline = new Date(2026, 0, 31);
  request.created_at = new Date(2026, 11, 9, 11, 31);
  request.consent_at = new Date(2026, 11, 9, 11, 32);

  const rows = sectionRows(buildSections(request));
  assert.equal(rows.get('Business start date'), '2019-03-01');
  assert.equal(rows.get('Notice received date'), '2026-11-10');
  assert.equal(rows.get('Response deadline'), '2026-12-15');
  assert.equal(rows.get('Filing deadline date'), '2026-01-31');
  assert.equal(rows.get('Submitted'), '2026-12-09 11:31');
  assert.equal(rows.get('Consent given at'), '2026-12-09 11:32');
});

test('business-only fields are omitted for individual requests', () => {
  const individual = { ...sampleRequest(), customer_type: 'individual' };
  const rows = sectionRows(buildSections(individual));
  assert.equal(rows.has('Registered business name'), false);
});

test('pdf export produces at least one page containing the request', () => {
  const request = sampleRequest();
  const pdf = buildPdf({
    reference: request.reference,
    sections: buildSections(request, { advisor: sampleAdvisor(), org: getOrgDetails() }),
    org: getOrgDetails(),
    logo: getLogoJpeg(),
  });

  const text = pdf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.match(text, /\/Type \/Page\b/);
  assert.match(text, /\/Count [1-9]\d*/);
  assert.ok(text.includes(request.reference));
  assert.ok(text.includes('health'));
  assert.ok(text.endsWith('%%EOF\n'));
});

test('pdf export embeds the brand logo and E-Nyagasambu contacts', () => {
  const request = sampleRequest();
  const pdf = buildPdf({
    reference: request.reference,
    sections: buildSections(request, { advisor: sampleAdvisor(), org: getOrgDetails() }),
    org: getOrgDetails(),
    logo: getLogoJpeg(),
  });
  const text = pdf.toString('latin1');

  assert.match(text, /\/Subtype \/Image\b/);
  assert.match(text, /\/Filter \/DCTDecode\b/);
  assert.match(text, /\/XObject << \/LogoImg 5 0 R >>/);
  assert.ok(text.includes('/LogoImg Do'));
  assert.ok(text.includes('+250 781 687 719'));
  assert.ok(text.includes('support@enyagasambu.rw'));
  assert.ok(text.includes('This document is the property of E-Nyagasambu.'));
});

function readZipEntries(buffer) {
  const eocdOffset = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.notEqual(eocdOffset, -1, 'missing end of central directory');
  const count = buffer.readUInt16LE(eocdOffset + 10);
  let cursor = buffer.readUInt32LE(eocdOffset + 16);
  const entries = {};

  for (let i = 0; i < count; i++) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50, 'bad central directory signature');
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLen);

    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50, `bad local header for ${name}`);
    const localFlags = buffer.readUInt16LE(localOffset + 6);
    assert.equal(localFlags & 0x0008, 0, `data descriptor flag must not be set for ${name}`);
    const localNameLen = buffer.readUInt16LE(localOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const data = buffer.subarray(dataStart, dataStart + compressedSize);
    assert.equal(method, 0, 'entries should be stored');
    entries[name] = data.toString('utf8');

    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function assertWellFormedTags(xml) {
  const tags = xml.match(/<[^>]*>/g) || [];
  for (const tag of tags) {
    const inner = tag.slice(1, -1);
    assert.equal(/[<>]/.test(inner), false, `malformed tag: ${tag}`);
  }
}

test('docx export is a valid zip containing the full document', () => {
  const request = sampleRequest();
  const docx = buildDocx({
    reference: request.reference,
    sections: buildSections(request, { advisor: sampleAdvisor(), org: getOrgDetails() }),
    org: getOrgDetails(),
    logo: getLogoJpeg(),
  });

  assert.equal(docx.subarray(0, 2).toString('latin1'), 'PK');
  const entries = readZipEntries(docx);
  assert.ok(entries['word/document.xml']);
  assert.ok(entries['[Content_Types].xml']);
  assertWellFormedTags(entries['word/document.xml']);
  assert.ok(entries['word/document.xml'].includes(request.reference));
  assert.ok(entries['word/document.xml'].includes('Tax health check'));
  assert.ok(entries['word/document.xml'].includes('Books and records available?'));
});

test('docx export embeds the brand logo and E-Nyagasambu contacts', () => {
  const request = sampleRequest();
  const docx = buildDocx({
    reference: request.reference,
    sections: buildSections(request, { advisor: sampleAdvisor(), org: getOrgDetails() }),
    org: getOrgDetails(),
    logo: getLogoJpeg(),
  });
  const entries = readZipEntries(docx);

  assert.ok(entries['word/media/image1.jpeg'], 'logo image must be packaged');
  assert.match(entries['word/_rels/document.xml.rels'], /media\/image1\.jpeg/);
  assert.match(entries['word/document.xml'], /r:embed="rIdImg1"/);
  assert.match(entries['[Content_Types].xml'], /Extension="jpeg" ContentType="image\/jpeg"/);
  assert.ok(entries['word/document.xml'].includes('+250 781 687 719'));
  assert.ok(entries['word/document.xml'].includes('support@enyagasambu.rw'));
  assert.ok(entries['word/document.xml'].includes('This document is the property of E-Nyagasambu.'));
});

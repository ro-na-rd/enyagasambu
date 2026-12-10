const crypto = require('crypto');
const pool = require('../config/db');
const { logger } = require('../config/logger');
const { notifyAdmins, notifyStaff } = require('../services/notificationService');
const { uploadPrivateToS3, getPrivateObject } = require('../services/s3Service');
const V = require('../utils/taxAdvisoryValidation');

const POLICY_VERSION = 'v1.0';
const TAX_ADVISORY_SPECIALIST_ROLE = 'Tax Advisory Client Support Specialist';

function isTaxAdvisorySpecialist(user) {
  return user?.is_staff === true && user.executive_role === TAX_ADVISORY_SPECIALIST_ROLE;
}

function canAccessRequest(user, request) {
  return (user?.role === 'admin' && !isTaxAdvisorySpecialist(user))
    || (isTaxAdvisorySpecialist(user) && request.assigned_to === user.id);
}

function getPayload(req) {
  if (req.is('multipart/form-data')) {
    try {
      return JSON.parse(req.body.payload || '{}');
    } catch {
      return {};
    }
  }
  return req.body || {};
}

function intOrNull(value) {
  const v = V.str(value);
  if (!/^\d{1,7}$/.test(v)) return null;
  return Number(v);
}

function buildRow(body) {
  return {
    customer_type: V.str(body.customerType),
    full_name: V.str(body.fullName),
    preferred_name: V.str(body.preferredName) || null,
    phone: V.str(body.phone),
    email: V.str(body.email),
    city: V.str(body.city) || null,
    district: V.str(body.district) || null,
    comm_method: V.str(body.commMethod) || null,
    preferred_language: V.str(body.preferredLanguage) || null,
    best_time_contact: V.str(body.bestTimeContact) || null,
    business_name: V.str(body.businessName) || null,
    trading_name: V.str(body.tradingName) || null,
    taxpayer_id: V.str(body.taxpayerId) || null,
    business_type: V.str(body.businessType) || null,
    industry: V.str(body.industry) || null,
    business_location: V.str(body.businessLocation) || null,
    employee_count: intOrNull(body.employeeCount),
    financial_year_end: V.str(body.financialYearEnd) || null,
    business_start_date: V.dateOrNull(body.businessStartDate),
    contact_person: V.str(body.contactPerson) || null,
    contact_person_role: V.str(body.contactPersonRole) || null,
    is_authorized: V.boolOrNull(body.isAuthorized) === true,
    description: V.str(body.description),
    desired_outcome: V.str(body.desiredOutcome) || null,
    background: V.str(body.background) || null,
    issue_stage: V.str(body.issueStage) || null,
    contacted_rra: V.boolOrNull(body.contactedRra),
    dispute_kind: V.str(body.disputeKind) || null,
    tax_period: V.str(body.taxPeriod),
    amount_involved: V.str(body.amountInvolved) || null,
    specific_questions: V.str(body.specificQuestions) || null,
    other_service: V.str(body.otherService) || null,
    existing_client: V.boolOrNull(body.existingClient),
    other_advisor: V.str(body.otherAdvisor) || null,
    consent_contact_third_party: V.boolOrNull(body.consentContactThirdParty) === true,
    has_filing_deadline: V.boolOrNull(body.hasFilingDeadline) === true,
    filing_deadline: V.dateOrNull(body.filingDeadline),
    has_rra_notice: V.boolOrNull(body.hasRraNotice) === true,
    notice_received_date: V.dateOrNull(body.noticeReceivedDate),
    notice_deadline: V.dateOrNull(body.noticeDeadline),
    pending_matter: V.str(body.pendingMatter) || null,
    urgency: V.str(body.urgency) || 'general',
    rra_registered: V.boolOrNull(body.rraRegistered),
    has_tin: V.boolOrNull(body.hasTin),
    vat_registered: V.boolOrNull(body.vatRegistered),
    paye_registered: V.boolOrNull(body.payeRegistered),
    declarations_current: V.boolOrNull(body.declarationsCurrent),
    unpaid_taxes: V.boolOrNull(body.unpaidTaxes),
    has_assessment: V.boolOrNull(body.hasAssessment),
    previous_objection: V.boolOrNull(body.previousObjection),
    current_advisor: V.str(body.currentAdvisor) || null,
    books_available: V.boolOrNull(body.booksAvailable),
    accounting_system: V.str(body.accountingSystem) || null,
    records_available: Array.isArray(body.recordsAvailable) && body.recordsAvailable.length
      ? JSON.stringify(body.recordsAvailable.map((r) => V.str(r)).filter(Boolean))
      : null,
    planned_documents: Array.isArray(body.plannedDocuments) && body.plannedDocuments.length
      ? JSON.stringify(body.plannedDocuments.map((d) => V.str(d)).filter(Boolean))
      : null,
    consultation_channel: V.str(body.consultationChannel),
    preferred_dates: V.str(body.preferredDates) || null,
    preferred_time: V.str(body.preferredTime) || null,
    timezone: V.str(body.timezone) || null,
    meeting_location: V.str(body.meetingLocation) || null,
    accessibility_needs: V.str(body.accessibilityNeeds) || null,
    consent_process: V.boolOrNull(body.consentProcess) === true,
    accuracy_confirmed: V.boolOrNull(body.accuracyConfirmed) === true,
    consent_marketing: V.boolOrNull(body.consentMarketing) === true,
    consent_whatsapp: V.boolOrNull(body.consentWhatsapp) === true,
    consent_policy_version: POLICY_VERSION,
    consent_ip: null,
    consent_at: new Date(),
    status: 'new',
    assigned_to: null,
  };
}

function newReference() {
  const year = new Date().getFullYear();
  const n = crypto.randomInt(0, 1000000);
  return `TAX-${year}-${String(n).padStart(6, '0')}`;
}

async function findSpecialist(conn, specialistId) {
  const [[specialist]] = await conn.query(
    'SELECT id, username FROM staff WHERE id = ? AND is_active = 1 AND executive_role = ?',
    [specialistId, TAX_ADVISORY_SPECIALIST_ROLE]
  );
  return specialist || null;
}

async function findStaffName(conn, staffId) {
  if (!staffId) return null;
  const [[staff]] = await conn.query('SELECT username FROM staff WHERE id = ?', [staffId]);
  return staff ? staff.username : null;
}

function assignmentNote(from, to) {
  return from ? `Reassigned from ${from} to ${to}` : `Assigned to ${to}`;
}

exports.submit = async (req, res) => {
  const body = getPayload(req);
  const errors = V.validateTaxAdvisoryRequest(body);
  const files = Array.isArray(req.files) ? req.files : [];

  if (files.length > V.MAX_FILES) {
    errors.push(`A maximum of ${V.MAX_FILES} documents may be attached`);
  }
  for (const f of files) {
    if (!V.isAllowedFile(f)) {
      errors.push(`File "${f.originalname}" has an unsupported type or exceeds 5MB`);
    }
  }
  if (errors.length) {
    return res.status(400).json({ message: errors.join('. ') });
  }

  const row = buildRow(body);
  row.consent_ip = req.ip || null;

  try {
    const dataCols = Object.keys(row);
    const insertSql = `INSERT INTO advisory_requests (reference, ${dataCols.join(', ')}) VALUES (?, ${dataCols.map(() => '?').join(', ')})`;

    let requestId = null;
    let reference = null;
    for (let attempt = 0; attempt < 5 && !requestId; attempt++) {
      reference = newReference();
      try {
        const [result] = await pool.query(insertSql, [reference, ...dataCols.map((c) => row[c])]);
        requestId = result.insertId;
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') continue;
        throw err;
      }
    }
    if (!requestId) {
      return res.status(500).json({ message: 'Could not allocate a reference number. Please try again.' });
    }

    const services = (Array.isArray(body.services) ? body.services : []).map((s) => V.str(s)).filter(Boolean);
    if (services.length) {
      await pool.query(
        `INSERT INTO advisory_request_services (request_id, service) VALUES ?`,
        [services.map((s) => [requestId, s])]
      );
    }

    await pool.query(
      'INSERT INTO advisory_request_status_history (request_id, from_status, to_status) VALUES (?, NULL, ?)',
      [requestId, 'new']
    );

    let storedDocs = 0;
    for (const f of files) {
      try {
        const { key } = await uploadPrivateToS3(f, `tax-advisory/${requestId}`);
        await pool.query(
          'INSERT INTO advisory_request_documents (request_id, filename, mime_type, size_bytes, storage_key) VALUES (?, ?, ?, ?, ?)',
          [requestId, V.str(f.originalname).slice(0, 255), f.mimetype, f.size, key]
        );
        storedDocs++;
      } catch (err) {
        logger.error('[TaxAdvisory] document upload failed:', err.message, { requestId });
      }
    }

    notifyAdmins(
      'New tax advisory request',
      `${reference}: ${row.full_name} requested ${services.length} service(s).`,
      'tax-advisory'
    );

    logger.info('[TaxAdvisory] request submitted', {
      requestId,
      reference,
      customerType: row.customer_type,
      services: services.length,
      documents: storedDocs,
    });

    res.status(201).json({
      message: 'Your request has been received. Our team will review it and contact you using your preferred communication method.',
      reference,
    });
  } catch (err) {
    logger.error('[TaxAdvisory] submit error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.list = async (req, res) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    if (!isAdmin && !isTaxAdvisorySpecialist(req.user)) {
      return res.status(403).json({ message: 'Tax Advisory Client Support Specialist access required' });
    }
    const where = isAdmin ? '' : 'WHERE r.assigned_to = ?';
    const params = isAdmin ? [] : [req.user.id];
    const [rows] = await pool.query(
      `SELECT r.*,
              (SELECT GROUP_CONCAT(s.service ORDER BY s.service)
                 FROM advisory_request_services s WHERE s.request_id = r.id) AS services,
              (SELECT COUNT(*)
                 FROM advisory_request_documents d WHERE d.request_id = r.id) AS document_count,
              assignee.username AS assigned_to_name
       FROM advisory_requests r
       LEFT JOIN staff assignee ON assignee.id = r.assigned_to
       ${where}
       ORDER BY r.created_at DESC
       LIMIT 200`,
      params
    );
    res.json(rows.map((r) => ({
      ...r,
      services: r.services ? r.services.split(',') : [],
    })));
  } catch (err) {
    logger.error('[TaxAdvisory] list error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

function parseJsonList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

exports.getOne = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT r.*, assignee.username AS assigned_to_name, approver.username AS approved_by_name
       FROM advisory_requests r
       LEFT JOIN staff assignee ON assignee.id = r.assigned_to
       LEFT JOIN staff approver ON approver.id = r.approved_by
       WHERE r.id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Request not found' });
    if (!canAccessRequest(req.user, rows[0])) return res.status(403).json({ message: 'You are not assigned to this request' });
    const [services] = await pool.query('SELECT service FROM advisory_request_services WHERE request_id = ?', [id]);
    const [docs] = await pool.query(
      'SELECT id, filename, mime_type, size_bytes, uploaded_at FROM advisory_request_documents WHERE request_id = ?',
      [id]
    );
    const [history] = await pool.query(
      `SELECT h.from_status, h.to_status, h.note, h.changed_by, h.created_at, s.username AS changed_by_name
       FROM advisory_request_status_history h
       LEFT JOIN staff s ON s.id = h.changed_by
       WHERE h.request_id = ? ORDER BY h.created_at ASC`,
      [id]
    );
    const [notes] = await pool.query(
      `SELECT an.id, an.body, an.created_at, s.username AS author_name
       FROM advisor_notes an
       LEFT JOIN staff s ON s.id = an.author_id
       WHERE an.request_id = ?
       ORDER BY an.created_at ASC`,
      [id]
    );
    res.json({
      ...rows[0],
      records_available: parseJsonList(rows[0].records_available),
      planned_documents: parseJsonList(rows[0].planned_documents),
      services: services.map((s) => s.service),
      documents: docs.map((doc) => ({
        ...doc,
        sizeLabel: `${(doc.size_bytes / 1024).toFixed(1)} KB`,
        mimeType: doc.mime_type,
      })),
      history,
      advisor_notes: notes,
    });
  } catch (err) {
    logger.error('[TaxAdvisory] getOne error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.updateStatus = async (req, res) => {
  const { status, note } = req.body || {};
  if (!V.REQUEST_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT status, assigned_to FROM advisory_requests WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Request not found' });
    if (!canAccessRequest(req.user, rows[0])) return res.status(403).json({ message: 'You are not assigned to this request' });
    const previous = rows[0].status;
    await pool.query('UPDATE advisory_requests SET status = ? WHERE id = ?', [status, id]);
    await pool.query(
      'INSERT INTO advisory_request_status_history (request_id, from_status, to_status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
      [id, previous, status, note ? String(note).slice(0, 500) : null, req.user?.id || null]
    );
    res.json({ message: 'Status updated' });
  } catch (err) {
    logger.error('[TaxAdvisory] updateStatus error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.approve = async (req, res) => {
  const specialistId = Number(req.body?.specialistId);
  const note = V.str(req.body?.note).slice(0, 500) || null;
  if (!Number.isInteger(specialistId) || specialistId <= 0) {
    return res.status(400).json({ message: 'A Tax Advisory Client Support Specialist must be selected' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const id = Number(req.params.id);
    const [[request]] = await conn.query('SELECT id, reference, full_name, status, approved_at, assigned_to FROM advisory_requests WHERE id = ? FOR UPDATE', [id]);
    if (!request) {
      await conn.rollback();
      return res.status(404).json({ message: 'Request not found' });
    }
    const specialist = await findSpecialist(conn, specialistId);
    if (!specialist) {
      await conn.rollback();
      return res.status(400).json({ message: 'Selected staff member is not an active Tax Advisory Client Support Specialist' });
    }

    const previousAssigneeName = await findStaffName(conn, request.assigned_to);
    const isReassignment = Boolean(request.assigned_to) && request.assigned_to !== specialistId;
    const alreadyApprovedHere = Boolean(request.approved_at) && request.assigned_to === specialistId && !isReassignment;

    if (alreadyApprovedHere) {
      await conn.rollback();
      return res.json({
        message: 'Request is already approved and assigned to this specialist',
        assignedTo: { id: specialist.id, name: specialist.username },
      });
    }

    if (request.approved_at) {
      await conn.query('UPDATE advisory_requests SET assigned_to = ? WHERE id = ?', [specialistId, id]);
      await conn.query(
        'INSERT INTO advisory_request_status_history (request_id, from_status, to_status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
        [id, request.status, request.status, note || assignmentNote(previousAssigneeName, specialist.username), req.user.id]
      );
    } else {
      await conn.query(
        'UPDATE advisory_requests SET status = ?, assigned_to = ?, approved_by = ?, approved_at = NOW() WHERE id = ?',
        ['approved', specialistId, req.user.id, id]
      );
      await conn.query(
        'INSERT INTO advisory_request_status_history (request_id, from_status, to_status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
        [id, request.status, 'approved', note || (previousAssigneeName
          ? assignmentNote(previousAssigneeName, specialist.username)
          : `Approved and assigned to ${specialist.username}`), req.user.id]
      );
    }
    await conn.commit();

    try {
      await notifyStaff(specialistId, 'Tax advisory request assigned', `${request.reference}: ${request.full_name} was assigned to you.`, 'tax-advisory', `/executive/tax-advisor/${id}`);
      if (isReassignment && request.assigned_to) {
        await notifyStaff(request.assigned_to, 'Tax advisory request reassigned', `${request.reference}: ${request.full_name} was reassigned to ${specialist.username}.`, 'tax-advisory', `/executive/tax-advisor/${id}`);
      }
    } catch (notifyErr) {
      logger.error('[TaxAdvisory] approval notification failed:', notifyErr);
    }

    return res.json({
      message: request.approved_at ? 'Request reassigned' : 'Request approved and assigned',
      assignedTo: { id: specialist.id, name: specialist.username },
    });
  } catch (err) {
    await conn.rollback();
    logger.error('[TaxAdvisory] approve error:', err);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

exports.listSpecialists = async (_req, res) => {
  try {
    const [staff] = await pool.query(
      'SELECT id, username, email, phone FROM staff WHERE is_active = 1 AND executive_role = ? ORDER BY username ASC',
      [TAX_ADVISORY_SPECIALIST_ROLE]
    );
    return res.json({ specialists: staff });
  } catch (err) {
    logger.error('[TaxAdvisory] listSpecialists error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.assign = async (req, res) => {
  const staffId = Number(req.body?.staffId);
  if (!Number.isInteger(staffId) || staffId <= 0) {
    return res.status(400).json({ message: 'staffId is required' });
  }
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    await conn.beginTransaction();
    const [[request]] = await conn.query(
      'SELECT reference, full_name, status, assigned_to FROM advisory_requests WHERE id = ? FOR UPDATE',
      [id]
    );
    if (!request) {
      await conn.rollback();
      return res.status(404).json({ message: 'Request not found' });
    }
    const staff = await findSpecialist(conn, staffId);
    if (!staff) {
      await conn.rollback();
      return res.status(400).json({ message: 'Selected staff member is not an active Tax Advisory Client Support Specialist' });
    }
    if (request.assigned_to === staffId) {
      await conn.rollback();
      return res.json({ message: 'Request is already assigned to this tax advisory specialist', assignedTo: { id: staff.id, name: staff.username } });
    }
    const previousAssigneeName = await findStaffName(conn, request.assigned_to);
    await conn.query('UPDATE advisory_requests SET assigned_to = ? WHERE id = ?', [staffId, id]);
    await conn.query(
      'INSERT INTO advisory_request_status_history (request_id, from_status, to_status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
      [id, request.status, request.status, V.str(req.body?.note).slice(0, 500) || assignmentNote(previousAssigneeName, staff.username), req.user?.id || null]
    );
    await conn.commit();

    try {
      await notifyStaff(staffId, 'Tax advisory request assigned', `${request.reference}: ${request.full_name} was assigned to you.`, 'tax-advisory', `/executive/tax-advisor/${id}`);
      if (request.assigned_to) {
        await notifyStaff(request.assigned_to, 'Tax advisory request reassigned', `${request.reference}: ${request.full_name} was reassigned to ${staff.username}.`, 'tax-advisory', `/executive/tax-advisor/${id}`);
      }
    } catch (notifyErr) {
      logger.error('[TaxAdvisory] assignment notification failed:', notifyErr);
    }
    res.json({ message: 'Request assigned', assignedTo: { id: staff.id, name: staff.username } });
  } catch (err) {
    await conn.rollback();
    logger.error('[TaxAdvisory] assign error:', err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    conn.release();
  }
};

exports.listNotes = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [requestRows] = await pool.query('SELECT id, assigned_to FROM advisory_requests WHERE id = ?', [id]);
    if (!requestRows.length) return res.status(404).json({ message: 'Request not found' });
    if (!canAccessRequest(req.user, requestRows[0])) {
      return res.status(403).json({ message: 'You are not authorized to view notes for this request' });
    }
    const [notes] = await pool.query(
      `SELECT an.id, an.body, an.created_at, s.username AS author_name
       FROM advisor_notes an
       LEFT JOIN staff s ON s.id = an.author_id
       WHERE an.request_id = ?
       ORDER BY an.created_at ASC`,
      [id]
    );
    res.json({ notes: notes.map((n) => ({ ...n, authorName: n.author_name || 'Unknown' })) });
  } catch (err) {
    logger.error('[TaxAdvisory] listNotes error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.addNote = async (req, res) => {
  const { body } = req.body || {};
  if (!body || String(body).trim().length === 0) {
    return res.status(400).json({ message: 'Note body is required' });
  }
  try {
    const id = Number(req.params.id);
    const [requestRows] = await pool.query('SELECT id, assigned_to FROM advisory_requests WHERE id = ?', [id]);
    if (!requestRows.length) return res.status(404).json({ message: 'Request not found' });
    if (!isTaxAdvisorySpecialist(req.user) || requestRows[0].assigned_to !== req.user.id) {
      return res.status(403).json({ message: 'Only the assigned advisor can add notes to this request' });
    }
    const [result] = await pool.query(
      `INSERT INTO advisor_notes (request_id, author_id, author_name, body) VALUES (?, ?, ?, ?)`,
      [id, req.user.id, req.user.username || req.user.id, String(body).trim().slice(0, 2000)]
    );
    const [[note]] = await pool.query(
      `SELECT an.id, an.body, an.created_at, s.username AS author_name
       FROM advisor_notes an
       LEFT JOIN staff s ON s.id = an.author_id
       WHERE an.id = ?`,
      [result.insertId]
    );
    res.status(201).json({ ...note, authorName: note.author_name || 'Unknown' });
  } catch (err) {
    logger.error('[TaxAdvisory] addNote error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.downloadDocument = async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    const docId = Number(req.params.docId);
    const [requestRows] = await pool.query('SELECT assigned_to FROM advisory_requests WHERE id = ?', [requestId]);
    if (!requestRows.length) return res.status(404).json({ message: 'Request not found' });
    if (!canAccessRequest(req.user, requestRows[0])) return res.status(403).json({ message: 'You are not assigned to this request' });
    const [rows] = await pool.query(
      'SELECT * FROM advisory_request_documents WHERE id = ? AND request_id = ?',
      [docId, requestId]
    );
    if (!rows.length) return res.status(404).json({ message: 'Document not found' });
    const doc = rows[0];
    const object = await getPrivateObject(doc.storage_key);
    const safeName = (doc.filename || 'document').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    res.set('Content-Type', doc.mime_type);
    res.set('Content-Disposition', `attachment; filename="${safeName}"`);
    logger.info('[TaxAdvisory] document downloaded', { requestId, docId, by: req.user?.id });
    object.Body.pipe(res);
  } catch (err) {
    logger.error('[TaxAdvisory] downloadDocument error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

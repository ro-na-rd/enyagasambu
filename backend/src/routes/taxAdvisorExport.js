const express = require('express');
const { authenticate } = require('../middleware/auth');
const { createLimiter } = require('../middleware/rateLimiter');
const pool = require('../config/db');
const { logger } = require('../config/logger');
const { buildSections } = require('../exports/buildSections');
const { buildPdf } = require('../exports/pdfExport');
const { buildDocx } = require('../exports/docxExport');

const TAX_ADVISORY_SPECIALIST_ROLE = 'Tax Advisory Client Support Specialist';

function isTaxAdvisorySpecialist(user) {
  return user?.is_staff === true && user.executive_role === TAX_ADVISORY_SPECIALIST_ROLE;
}

function canAccessRequest(user, request) {
  return (user?.role === 'admin' && !isTaxAdvisorySpecialist(user))
    || (isTaxAdvisorySpecialist(user) && request.assigned_to === user.id);
}

const router = express.Router();
const limiter = createLimiter({ windowMs: 60_000, max: 20 });

/**
 * GET /api/tax-advisor/requests/:id/export?format=pdf|docx
 * Export a tax advisory request as PDF or Word document.
 * Access: admin (any request) or assigned tax advisory specialist (their assigned requests only).
 */
router.get(
  '/requests/:id/export',
  authenticate,
  limiter,
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid request ID' });
      }

      const format = req.query.format === 'docx' ? 'docx' : 'pdf';

      // Fetch the full request with all related data
      const [rows] = await pool.query(
        // Correlated subqueries instead of GROUP BY: selecting r.* next to a
        // GROUP BY only works when ONLY_FULL_GROUP_BY is off, which is a
        // fragile assumption to bake into a route.
        `SELECT r.*,
                (SELECT GROUP_CONCAT(s.service ORDER BY s.service)
                   FROM advisory_request_services s WHERE s.request_id = r.id) AS services,
                (SELECT COUNT(*)
                   FROM advisory_request_documents d WHERE d.request_id = r.id) AS document_count,
                assignee.username AS assigned_to_name,
                approver.username AS approved_by_name
         FROM advisory_requests r
         LEFT JOIN staff assignee ON assignee.id = r.assigned_to
         LEFT JOIN staff approver ON approver.id = r.approved_by
         WHERE r.id = ?`,
        [id]
      );
      if (!rows.length) {
        return res.status(404).json({ error: 'Request not found' });
      }
      const request = rows[0];

      if (!canAccessRequest(req.user, request)) {
        return res.status(403).json({ error: 'You are not authorized to export this request' });
      }

      // Fetch documents with details
      const [docs] = await pool.query(
        `SELECT id, filename, mime_type, size_bytes FROM advisory_request_documents WHERE request_id = ? ORDER BY uploaded_at`,
        [id]
      );
      request.documents = docs.map((d) => ({
        ...d,
        sizeLabel: (d.size_bytes / 1024).toFixed(1) + ' KB',
        mimeType: d.mime_type,
      }));

      // Fetch status history
      const [history] = await pool.query(
        `SELECT from_status, to_status, note, changed_by, created_at
         FROM advisory_request_status_history
         WHERE request_id = ? ORDER BY created_at ASC`,
        [id]
      );
      request.history = history.map((h) => ({
        ...h,
        from: h.from_status,
        to: h.to_status,
        at: h.created_at,
      }));

      // Fetch advisor notes (internal)
      const [notes] = await pool.query(
        `SELECT an.body, an.created_at, s.username AS author_name
         FROM advisor_notes an
         LEFT JOIN staff s ON s.id = an.author_id
         WHERE an.request_id = ?
         ORDER BY an.created_at ASC`,
        [id]
      );
      request.advisor_notes = notes.map((n) => ({
        ...n,
        authorName: n.author_name || 'Unknown',
      }));

      const parseList = (value) => {
        if (!value) return [];
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return String(value).split(',').map((item) => item.trim()).filter(Boolean);
        }
      };

      request.services = request.services ? request.services.split(',') : [];
      request.records_available = parseList(request.records_available);
      request.planned_documents = parseList(request.planned_documents);
      request.advisor_notes = request.advisor_notes || [];

      const sections = buildSections(request);
      const payload = {
        reference: request.reference,
        sections,
        generatedBy: req.user.username || req.user.id,
      };

      // Audit log
      await pool.query(
        `INSERT INTO executive_audit_log (staff_id, executive_role, action, module, record_id, new_value, ip_address)
         VALUES (?, ?, 'tax_request_export', 'tax_advisory', ?, ?, ?)`,
        [req.user.id, req.user.executive_role || req.user.role || 'user', id, JSON.stringify({ format }), req.ip]
      ).catch((err) => logger.error('[Export] audit log failed:', err.message));

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const filename = `${request.reference}.${format}`;

      if (format === 'pdf') {
        const pdfBuffer = buildPdf(payload);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.send(pdfBuffer);
      }

      const docxBuffer = await buildDocx(payload);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(docxBuffer);
    } catch (err) {
      logger.error('[Export] error:', err);
      next(err);
    }
  }
);

module.exports = router;

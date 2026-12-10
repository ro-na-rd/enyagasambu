const router = require('express').Router();
const { authenticate, requireAdmin, requireStaff, requireStaffManagementExecutive, requireStaffEmailManager } = require('../middleware/auth');
const { executiveRateLimiter } = require('../middleware/rateLimiter');
const ctrl = require('../controllers/executiveController');

router.use(authenticate, executiveRateLimiter);

// Self-service profile is available to every staff account, including tax advisors.
router.get('/profile', requireStaff, ctrl.getProfile);
router.put('/profile', requireStaff, ctrl.updateProfile);
router.post('/change-password', requireStaff, ctrl.changePassword);

// Every dashboard and management route requires an admin-level account.
router.use(requireAdmin);

router.get('/ceo', ctrl.getCEODashboard);
router.get('/cio', ctrl.getCIODashboard);
router.get('/cio/health', ctrl.getCIOHealth);
router.get('/coo', ctrl.getCOODashboard);
router.get('/cmo', ctrl.getCMODashboard);
router.get('/cfo', ctrl.getCFODashboard);
router.get('/audit-log', ctrl.getAuditLog);
router.get('/approvals', ctrl.getApprovals);
router.post('/approvals/:id/review', ctrl.reviewApproval);

router.get('/alerts', ctrl.getAlerts);
router.post('/alerts/:id/dismiss', ctrl.dismissAlert);
router.post('/approvals/create', ctrl.createApproval);
router.get('/approvals/filter', ctrl.getApprovalsByType);
router.get('/export', ctrl.exportDashboardData);
router.get('/permissions/:role', ctrl.getRolePermissions);

router.get('/staff', ctrl.listStaff);
router.post('/staff', requireStaffManagementExecutive, ctrl.createStaff);
router.put('/staff/:id', requireStaffManagementExecutive, ctrl.updateStaff);
router.put('/staff/:id/email', requireStaffEmailManager, ctrl.updateStaffEmail);
router.delete('/staff/:id', requireStaffManagementExecutive, ctrl.deleteStaff);

module.exports = router;

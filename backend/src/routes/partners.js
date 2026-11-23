const router = require('express').Router();
const multer = require('multer');
const { authenticate, requireAdmin } = require('../middleware/auth');
const {
  listPublicPartners,
  listAllPartners,
  createPartner,
  updatePartner,
  deletePartner,
} = require('../controllers/partnerController');

const requireAdminOrExecutiveMgmt = (req, res, next) => {
  const isAdmin = req.user?.role === 'admin';
  const canMgmt = req.user?.is_staff === true && ['CEO', 'CTO', 'COO'].includes(String(req.user?.executive_role || '').toUpperCase());
  if (!isAdmin && !canMgmt) {
    return res.status(403).json({ message: 'Admin or CEO/CTO/COO access required' });
  }
  next();
};

// Public: active partners only
router.get('/', listPublicPartners);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, file.mimetype.startsWith('image/'));
  },
});

// Admin: full CRUD
router.get('/admin', authenticate, requireAdminOrExecutiveMgmt, listAllPartners);
router.post('/admin', authenticate, requireAdminOrExecutiveMgmt, upload.single('logo'), createPartner);
router.put('/admin/:id', authenticate, requireAdminOrExecutiveMgmt, upload.single('logo'), updatePartner);
router.delete('/admin/:id', authenticate, requireAdminOrExecutiveMgmt, deletePartner);

module.exports = router;

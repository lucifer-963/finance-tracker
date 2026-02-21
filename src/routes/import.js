const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authMiddleware = require('../middleware/auth');
const importController = require('../controllers/importController');

const router = express.Router();
router.use(authMiddleware);

const uploadDir = path.join(process.cwd(), 'uploads', 'imports');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '').toLowerCase();
    if (['.csv', '.pdf'].includes(ext)) cb(null, true);
    else cb(new Error('Only CSV and PDF allowed'), false);
  },
});

router.post('/statement', upload.single('file'), importController.importStatement);

module.exports = router;

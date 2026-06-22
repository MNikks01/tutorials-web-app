/**
 * Upload Routes (S3 presigned URLs — preview for Module 03)
 * Module 02: EC2 & Backend Deployment
 */

const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const uploadsController = require('../controllers/uploadsController');

// Get a presigned URL for direct S3 upload
router.post('/presign', authenticate, uploadsController.getPresignedUrl);

// Confirm upload completed
router.post('/confirm', authenticate, uploadsController.confirmUpload);

module.exports = router;

/**
 * User Routes
 * Module 02: EC2 & Backend Deployment
 */

const express = require('express');
const router = express.Router();
const usersController = require('../controllers/usersController');
const { authenticate } = require('../middleware/auth');

// Public routes
router.post('/register', usersController.register);
router.post('/login', usersController.login);

// Protected routes
router.get('/me', authenticate, usersController.getProfile);
router.put('/me', authenticate, usersController.updateProfile);
router.delete('/me', authenticate, usersController.deleteAccount);

// Admin routes
router.get('/', authenticate, usersController.listUsers);
router.get('/:id', authenticate, usersController.getUser);

module.exports = router;

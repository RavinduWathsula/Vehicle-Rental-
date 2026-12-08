const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { authenticateUser, requireAdmin } = require('../middleware/authMiddleware');

// All notification routes require authentication
router.use(authenticateUser);

// @route   GET /api/notifications
router.get('/', notificationController.getNotifications);

// @route   PUT /api/notifications/read-all
router.put('/read-all', notificationController.markAllAsRead);

// @route   PUT /api/notifications/:id/read
router.put('/:id/read', notificationController.markAsRead);

// @route   POST /api/notifications/broadcast (Admin only)
router.post('/broadcast', requireAdmin, notificationController.sendBroadcast);

// @route   DELETE /api/notifications/:id
router.delete('/:id', notificationController.deleteNotification);

// @route   DELETE /api/notifications
router.delete('/', notificationController.clearAll);

module.exports = router;

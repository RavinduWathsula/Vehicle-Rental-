const notificationService = require('../services/notification.service');

class NotificationController {
  /**
   * Get current user's notifications
   * GET /api/notifications
   */
  getNotifications = async (req, res, next) => {
    try {
      const limit = parseInt(req.query.limit, 10) || 30;
      const data = await notificationService.getUserNotifications(req.user.id, req.user.role, limit);
      res.status(200).json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark a single notification as read
   * PUT /api/notifications/:id/read
   */
  markAsRead = async (req, res, next) => {
    try {
      await notificationService.markAsRead(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        message: 'Notification marked as read.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark all notifications as read
   * PUT /api/notifications/read-all
   */
  markAllAsRead = async (req, res, next) => {
    try {
      await notificationService.markAllAsRead(req.user.id);
      res.status(200).json({
        success: true,
        message: 'All notifications marked as read.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete a notification
   * DELETE /api/notifications/:id
   */
  deleteNotification = async (req, res, next) => {
    try {
      await notificationService.deleteNotification(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        message: 'Notification deleted.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Clear all notifications for current user
   * DELETE /api/notifications
   */
  clearAll = async (req, res, next) => {
    try {
      await notificationService.clearAll(req.user.id);
      res.status(200).json({
        success: true,
        message: 'All notifications cleared.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Admin Broadcast announcement/promotion to all active customers
   * POST /api/notifications/broadcast
   */
  sendBroadcast = async (req, res, next) => {
    try {
      const { title, message, type = 'promotion' } = req.body;
      if (!title || !message) {
        return res.status(400).json({
          success: false,
          message: 'Title and message are required for a broadcast.'
        });
      }

      const recipientCount = await notificationService.notifyAllCustomers({ title, message, type });
      await notificationService.notifyAdmins({
        title: 'Broadcast Sent',
        message: `"${title}" delivered to ${recipientCount} active customers.`,
        type: 'system'
      });

      res.status(201).json({
        success: true,
        message: `Broadcast sent to ${recipientCount} customers.`,
        data: { recipientCount }
      });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new NotificationController();

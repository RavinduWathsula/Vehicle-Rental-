const { pool } = require('../config/database');

class NotificationService {
  /**
   * Create a notification for a specific user (non-blocking / safe)
   */
  async createNotification(userId, { title, message, type = 'system' }) {
    if (!userId || !title || !message) return null;
    try {
      const validType = ['booking', 'payment', 'system', 'promotion'].includes(type) ? type : 'system';
      const [result] = await pool.query(
        'INSERT INTO notifications (user_id, title, message, type, is_read) VALUES (?, ?, ?, ?, FALSE)',
        [userId, title, message, validType]
      );
      return result.insertId;
    } catch (err) {
      console.error('[NotificationService] Failed to create notification:', err.message);
      return null;
    }
  }

  /**
   * Notify all active admin and staff users
   */
  async notifyAdmins({ title, message, type = 'system' }) {
    try {
      const [admins] = await pool.query(
        "SELECT id FROM users WHERE role IN ('admin', 'staff') AND status = 'active'"
      );
      if (!admins || admins.length === 0) return;
      await Promise.all(
        admins.map((admin) => this.createNotification(admin.id, { title, message, type }))
      );
    } catch (err) {
      console.error('[NotificationService] Failed to notify admins:', err.message);
    }
  }

  /**
   * Notify all active customer users (Broadcast announcement/promo)
   */
  async notifyAllCustomers({ title, message, type = 'promotion' }) {
    try {
      const [customers] = await pool.query(
        "SELECT id FROM users WHERE role = 'customer' AND status = 'active'"
      );
      if (!customers || customers.length === 0) return 0;
      await Promise.all(
        customers.map((c) => this.createNotification(c.id, { title, message, type }))
      );
      return customers.length;
    } catch (err) {
      console.error('[NotificationService] Failed to notify customers:', err.message);
      return 0;
    }
  }

  /**
   * Get notifications for the authenticated user.
   * For admins, if no notifications exist yet, also generates live initial system notice.
   */
  async getUserNotifications(userId, userRole = 'customer', limit = 30) {
    const [rows] = await pool.query(
      `SELECT id, user_id, title, message, type, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      [userId, parseInt(limit, 10) || 30]
    );

    const [unreadRows] = await pool.query(
      'SELECT COUNT(*) as unreadCount FROM notifications WHERE user_id = ? AND is_read = FALSE',
      [userId]
    );

    return {
      notifications: rows || [],
      unreadCount: parseInt(unreadRows[0]?.unreadCount, 10) || 0
    };
  }

  async markAsRead(notificationId, userId) {
    const [result] = await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
      [notificationId, userId]
    );
    return result.affectedRows > 0;
  }

  async markAllAsRead(userId) {
    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
      [userId]
    );
    return true;
  }

  async deleteNotification(notificationId, userId) {
    const [result] = await pool.query(
      'DELETE FROM notifications WHERE id = ? AND user_id = ?',
      [notificationId, userId]
    );
    return result.affectedRows > 0;
  }

  async clearAll(userId) {
    await pool.query('DELETE FROM notifications WHERE user_id = ?', [userId]);
    return true;
  }
}

module.exports = new NotificationService();

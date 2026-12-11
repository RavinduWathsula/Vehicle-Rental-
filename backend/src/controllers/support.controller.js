const { pool } = require('../config/database');

const categories = new Set(['booking', 'payment', 'vehicle', 'driver', 'other']);
const statuses = new Set(['open', 'in_progress', 'waiting_customer', 'resolved']);
const priorities = new Set(['low', 'normal', 'high']);

class SupportController {
  getCustomerTickets = async (req, res, next) => {
    try {
      const [tickets] = await pool.execute(
        `SELECT t.id, t.booking_id, t.subject, t.category, t.priority, t.status, t.created_at, t.updated_at,
                b.booking_reference
         FROM support_tickets t LEFT JOIN bookings b ON b.id = t.booking_id
         WHERE t.user_id = ? ORDER BY t.updated_at DESC`,
        [req.user.id]
      );
      const messages = await this._loadMessages(tickets.map((ticket) => ticket.id));
      res.status(200).json({ success: true, data: tickets.map((ticket) => ({ ...ticket, messages: messages.get(ticket.id) || [] })) });
    } catch (error) { next(error); }
  };

  createCustomerTicket = async (req, res, next) => {
    const connection = await pool.getConnection();
    try {
      const { subject, category = 'other', booking_id = null, message } = req.body;
      if (typeof subject !== 'string' || !subject.trim() || subject.trim().length > 180) return res.status(400).json({ success: false, message: 'Enter a subject of up to 180 characters.' });
      if (!categories.has(category)) return res.status(400).json({ success: false, message: 'Choose a valid issue category.' });
      if (typeof message !== 'string' || !message.trim() || message.trim().length > 5000) return res.status(400).json({ success: false, message: 'Enter a message of up to 5000 characters.' });
      if (booking_id !== null) {
        const [bookingRows] = await connection.execute('SELECT id FROM bookings WHERE id = ? AND user_id = ?', [booking_id, req.user.id]);
        if (!bookingRows.length) return res.status(400).json({ success: false, message: 'Select one of your own bookings.' });
      }
      await connection.beginTransaction();
      const [ticketResult] = await connection.execute(
        'INSERT INTO support_tickets (user_id, booking_id, subject, category) VALUES (?, ?, ?, ?)',
        [req.user.id, booking_id || null, subject.trim(), category]
      );
      await connection.execute(
        'INSERT INTO support_messages (ticket_id, sender_id, is_admin, message) VALUES (?, ?, FALSE, ?)',
        [ticketResult.insertId, req.user.id, message.trim()]
      );
      await connection.commit();
      res.status(201).json({ success: true, message: 'Support request created.', data: { id: ticketResult.insertId } });
    } catch (error) {
      await connection.rollback();
      next(error);
    } finally { connection.release(); }
  };

  replyAsCustomer = async (req, res, next) => {
    try {
      const text = req.body.message;
      if (typeof text !== 'string' || !text.trim() || text.trim().length > 5000) return res.status(400).json({ success: false, message: 'Enter a message of up to 5000 characters.' });
      const [tickets] = await pool.execute('SELECT id, status FROM support_tickets WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
      if (!tickets.length) return res.status(404).json({ success: false, message: 'Support request not found.' });
      await pool.execute('INSERT INTO support_messages (ticket_id, sender_id, is_admin, message) VALUES (?, ?, FALSE, ?)', [tickets[0].id, req.user.id, text.trim()]);
      await pool.execute("UPDATE support_tickets SET status = 'open' WHERE id = ? AND status = 'resolved'", [tickets[0].id]);
      await pool.execute('UPDATE support_tickets SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [tickets[0].id]);
      res.status(201).json({ success: true, message: 'Reply sent.' });
    } catch (error) { next(error); }
  };

  getAdminTickets = async (_req, res, next) => {
    try {
      const [tickets] = await pool.query(
        `SELECT t.id, t.booking_id, t.subject, t.category, t.priority, t.status, t.created_at, t.updated_at,
                u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
                b.booking_reference, v.brand, v.model
         FROM support_tickets t JOIN users u ON u.id = t.user_id
         LEFT JOIN bookings b ON b.id = t.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         ORDER BY FIELD(t.status, 'open', 'in_progress', 'waiting_customer', 'resolved'),
                  FIELD(t.priority, 'high', 'normal', 'low'), t.updated_at DESC LIMIT 500`
      );
      const messages = await this._loadMessages(tickets.map((ticket) => ticket.id));
      res.status(200).json({ success: true, data: tickets.map((ticket) => ({ ...ticket, messages: messages.get(ticket.id) || [] })) });
    } catch (error) { next(error); }
  };

  replyAsAdmin = async (req, res, next) => {
    try {
      const text = req.body.message;
      if (typeof text !== 'string' || !text.trim() || text.trim().length > 5000) return res.status(400).json({ success: false, message: 'Enter a reply of up to 5000 characters.' });
      const [tickets] = await pool.execute('SELECT id FROM support_tickets WHERE id = ?', [req.params.id]);
      if (!tickets.length) return res.status(404).json({ success: false, message: 'Support request not found.' });
      await pool.execute('INSERT INTO support_messages (ticket_id, sender_id, is_admin, message) VALUES (?, ?, TRUE, ?)', [tickets[0].id, req.user.id, text.trim()]);
      await pool.execute("UPDATE support_tickets SET status = 'waiting_customer', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [tickets[0].id]);
      res.status(201).json({ success: true, message: 'Reply sent to customer.' });
    } catch (error) { next(error); }
  };

  updateTicket = async (req, res, next) => {
    try {
      const { status, priority } = req.body;
      if (status !== undefined && !statuses.has(status)) return res.status(400).json({ success: false, message: 'Choose a valid support status.' });
      if (priority !== undefined && !priorities.has(priority)) return res.status(400).json({ success: false, message: 'Choose a valid priority.' });
      if (status === undefined && priority === undefined) return res.status(400).json({ success: false, message: 'No support updates were provided.' });
      const fields = [];
      const values = [];
      if (status !== undefined) { fields.push('status = ?'); values.push(status); }
      if (priority !== undefined) { fields.push('priority = ?'); values.push(priority); }
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(req.params.id);
      const [result] = await pool.execute(`UPDATE support_tickets SET ${fields.join(', ')} WHERE id = ?`, values);
      if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Support request not found.' });
      res.status(200).json({ success: true, message: 'Support request updated.' });
    } catch (error) { next(error); }
  };

  getAdminReviews = async (_req, res, next) => {
    try {
      const [reviews] = await pool.query(
        `SELECT r.id, r.booking_id, r.user_id, r.vehicle_id, r.rating, r.comment, r.status,
                r.admin_response, r.responded_by, r.responded_at, r.created_at,
                u.name AS customer_name, u.email AS customer_email,
                v.brand, v.model, b.booking_reference
         FROM reviews r JOIN users u ON u.id = r.user_id
         JOIN vehicles v ON v.id = r.vehicle_id JOIN bookings b ON b.id = r.booking_id
         ORDER BY FIELD(r.status, 'pending', 'approved', 'rejected'), r.created_at DESC LIMIT 500`
      );
      res.status(200).json({ success: true, data: reviews });
    } catch (error) { next(error); }
  };

  updateReview = async (req, res, next) => {
    try {
      const { status, admin_response } = req.body;
      if (status !== undefined && !['pending', 'approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Choose a valid review status.' });
      if (admin_response !== undefined && (typeof admin_response !== 'string' || admin_response.length > 3000)) return res.status(400).json({ success: false, message: 'Review response must be under 3000 characters.' });
      if (status === undefined && admin_response === undefined) return res.status(400).json({ success: false, message: 'No review updates were provided.' });
      const fields = [];
      const values = [];
      if (status !== undefined) { fields.push('status = ?'); values.push(status); }
      if (admin_response !== undefined) {
        const response = admin_response.trim();
        fields.push('admin_response = ?', 'responded_by = ?', 'responded_at = ?');
        values.push(response || null, response ? req.user.id : null, response ? new Date() : null);
      }
      values.push(req.params.id);
      const [result] = await pool.execute(`UPDATE reviews SET ${fields.join(', ')} WHERE id = ?`, values);
      if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Review not found.' });
      res.status(200).json({ success: true, message: 'Review updated.' });
    } catch (error) { next(error); }
  };

  _loadMessages = async (ticketIds) => {
    if (!ticketIds.length) return new Map();
    const placeholders = ticketIds.map(() => '?').join(',');
    const [rows] = await pool.query(
      `SELECT m.id, m.ticket_id, m.sender_id, m.is_admin, m.message, m.created_at, u.name AS sender_name
       FROM support_messages m JOIN users u ON u.id = m.sender_id
       WHERE m.ticket_id IN (${placeholders}) ORDER BY m.created_at ASC, m.id ASC`,
      ticketIds
    );
    const grouped = new Map();
    for (const row of rows) {
      if (!grouped.has(row.ticket_id)) grouped.set(row.ticket_id, []);
      grouped.get(row.ticket_id).push(row);
    }
    return grouped;
  };
}

module.exports = new SupportController();

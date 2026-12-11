const { pool } = require('../config/database');

class ReviewController {
  getVehicleReviews = async (req, res, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT r.id, r.rating, r.comment, r.admin_response, r.responded_at, r.created_at,
                u.name AS customer_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.vehicle_id = ? AND r.status = 'approved'
         ORDER BY r.created_at DESC`,
        [req.params.vehicleId]
      );
      res.status(200).json({ success: true, data: rows });
    } catch (error) { next(error); }
  };

  getMyReviews = async (req, res, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT r.id, r.booking_id, r.vehicle_id, r.rating, r.comment, r.status,
                r.admin_response, r.responded_at, r.created_at, v.brand, v.model
         FROM reviews r JOIN vehicles v ON v.id = r.vehicle_id
         WHERE r.user_id = ? ORDER BY r.created_at DESC`,
        [req.user.id]
      );
      res.status(200).json({ success: true, data: rows });
    } catch (error) { next(error); }
  };

  createReview = async (req, res, next) => {
    try {
      const bookingId = Number(req.body.booking_id);
      const rating = Number(req.body.rating);
      const comment = req.body.comment || '';
      if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ success: false, message: 'Choose a completed rental.' });
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ success: false, message: 'Choose a rating from 1 to 5.' });
      if (typeof comment !== 'string' || comment.length > 3000) return res.status(400).json({ success: false, message: 'Review must be under 3000 characters.' });
      const [bookings] = await pool.execute("SELECT id, vehicle_id FROM bookings WHERE id = ? AND user_id = ? AND booking_status = 'completed'", [bookingId, req.user.id]);
      if (!bookings.length) return res.status(403).json({ success: false, message: 'Reviews are available for your completed rentals.' });
      const [existing] = await pool.execute('SELECT id FROM reviews WHERE booking_id = ?', [bookingId]);
      if (existing.length) return res.status(409).json({ success: false, message: 'A review has already been submitted for this rental.' });
      const [result] = await pool.execute('INSERT INTO reviews (booking_id, user_id, vehicle_id, rating, comment, status) VALUES (?, ?, ?, ?, ?, \'pending\')', [bookingId, req.user.id, bookings[0].vehicle_id, rating, comment.trim()]);
      res.status(201).json({ success: true, message: 'Review submitted for moderation.', data: { id: result.insertId } });
    } catch (error) { next(error); }
  };
}

module.exports = new ReviewController();

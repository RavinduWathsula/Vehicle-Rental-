const { pool } = require('../config/database');

const MAX_PHOTOS = 5;
const MAX_PHOTO_LENGTH = 2_000_000;
const validTypes = new Set(['pickup', 'return']);
const validConditions = new Set(['excellent', 'good', 'fair', 'damaged']);

class HandoverController {
  getChecklists = async (_req, res, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT b.id, b.booking_reference, b.booking_status, b.pickup_datetime, b.return_datetime,
                b.vehicle_id, v.brand, v.model, v.registration_number,
                u.name AS customer_name,
                hc.id AS checklist_id, hc.check_type, hc.mileage, hc.fuel_level,
                hc.condition_rating, hc.notes, hc.photos, hc.actual_datetime,
                hc.is_late, hc.late_minutes, hc.checked_by, hc.created_at AS checked_at
         FROM bookings b
         JOIN vehicles v ON v.id = b.vehicle_id
         JOIN users u ON u.id = b.user_id
         LEFT JOIN handover_checklists hc ON hc.booking_id = b.id
         WHERE b.booking_status IN ('confirmed', 'active', 'completed')
         ORDER BY b.pickup_datetime DESC, hc.check_type ASC`
      );
      const byBooking = new Map();
      for (const row of rows) {
        if (!byBooking.has(row.id)) {
          byBooking.set(row.id, {
            id: row.id,
            booking_reference: row.booking_reference,
            booking_status: row.booking_status,
            pickup_datetime: row.pickup_datetime,
            return_datetime: row.return_datetime,
            vehicle_id: row.vehicle_id,
            brand: row.brand,
            model: row.model,
            registration_number: row.registration_number,
            customer_name: row.customer_name,
            checklists: {},
          });
        }
        if (row.checklist_id) {
          byBooking.get(row.id).checklists[row.check_type] = {
            id: row.checklist_id,
            mileage: row.mileage,
            fuel_level: row.fuel_level,
            condition_rating: row.condition_rating,
            notes: row.notes,
            photos: row.photos ? JSON.parse(row.photos) : [],
            actual_datetime: row.actual_datetime,
            is_late: Boolean(row.is_late),
            late_minutes: row.late_minutes,
            checked_by: row.checked_by,
            checked_at: row.checked_at,
          };
        }
      }
      res.status(200).json({ success: true, data: Array.from(byBooking.values()) });
    } catch (error) {
      next(error);
    }
  };

  saveChecklist = async (req, res, next) => {
    try {
      const bookingId = Number(req.params.id);
      const { check_type, mileage, fuel_level, condition_rating, notes = '', photos = [], actual_datetime } = req.body;
      if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ success: false, message: 'Invalid booking.' });
      if (!validTypes.has(check_type)) return res.status(400).json({ success: false, message: 'Choose pickup or return.' });
      if (!Number.isFinite(Number(mileage)) || Number(mileage) < 0) return res.status(400).json({ success: false, message: 'Enter a valid mileage.' });
      if (!Number.isFinite(Number(fuel_level)) || Number(fuel_level) < 0 || Number(fuel_level) > 100) return res.status(400).json({ success: false, message: 'Fuel level must be from 0 to 100.' });
      if (!validConditions.has(condition_rating)) return res.status(400).json({ success: false, message: 'Choose a vehicle condition.' });
      if (typeof notes !== 'string' || notes.length > 5000) return res.status(400).json({ success: false, message: 'Notes must be under 5000 characters.' });
      if (!Array.isArray(photos) || photos.length > MAX_PHOTOS || photos.some((photo) => typeof photo !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(photo) || photo.length > MAX_PHOTO_LENGTH)) {
        return res.status(400).json({ success: false, message: 'Add up to five JPEG, PNG, or WebP photos (2 MB each).' });
      }
      const actualDate = new Date(actual_datetime);
      if (!actual_datetime || Number.isNaN(actualDate.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid handover date and time.' });

      const [bookingRows] = await pool.execute(
        'SELECT id, booking_status, pickup_datetime, return_datetime FROM bookings WHERE id = ?',
        [bookingId]
      );
      if (!bookingRows.length) return res.status(404).json({ success: false, message: 'Booking not found.' });
      if (!['confirmed', 'active', 'completed'].includes(bookingRows[0].booking_status)) {
        return res.status(409).json({ success: false, message: 'Only confirmed or active bookings can have handover checks.' });
      }
      const scheduled = new Date(bookingRows[0][check_type === 'pickup' ? 'pickup_datetime' : 'return_datetime']);
      const lateMinutes = check_type === 'return' ? Math.max(0, Math.floor((actualDate.getTime() - scheduled.getTime()) / 60000)) : 0;
      const checkedBy = req.user?.id || req.user?.userId || null;
      await pool.execute(
        `INSERT INTO handover_checklists
           (booking_id, check_type, mileage, fuel_level, condition_rating, notes, photos, actual_datetime, is_late, late_minutes, checked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE mileage = VALUES(mileage), fuel_level = VALUES(fuel_level),
           condition_rating = VALUES(condition_rating), notes = VALUES(notes), photos = VALUES(photos),
           actual_datetime = VALUES(actual_datetime), is_late = VALUES(is_late), late_minutes = VALUES(late_minutes),
           checked_by = VALUES(checked_by), updated_at = CURRENT_TIMESTAMP`,
        [bookingId, check_type, Number(mileage), Number(fuel_level), condition_rating, notes.trim(), JSON.stringify(photos), actualDate, lateMinutes > 0, lateMinutes, checkedBy]
      );
      res.status(200).json({ success: true, message: 'Handover checklist saved.', data: { is_late: lateMinutes > 0, late_minutes: lateMinutes } });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new HandoverController();

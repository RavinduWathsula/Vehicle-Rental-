const { pool } = require('../config/database');

const methods = new Set(['credit_card', 'debit_card', 'paypal', 'cash', 'bank_transfer']);
const cents = (amount) => Math.round(Number(amount || 0) * 100);

async function updateBookingPaymentStatus(connection, bookingId, totalAmount) {
  const [[paymentRow]] = await connection.query(
    "SELECT COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0) AS paid FROM payments WHERE booking_id = ?",
    [bookingId]
  );
  const [[refundRow]] = await connection.query('SELECT COALESCE(SUM(amount), 0) AS refunded FROM refunds WHERE booking_id = ?', [bookingId]);
  const paid = cents(paymentRow.paid);
  const refunded = cents(refundRow.refunded);
  const netPaid = Math.max(0, paid - refunded);
  const total = cents(totalAmount);
  const paymentStatus = refunded > 0 && refunded >= paid ? 'refunded' : netPaid >= total ? 'paid' : netPaid > 0 ? 'partial' : 'pending';
  await connection.execute('UPDATE bookings SET payment_status = ? WHERE id = ?', [paymentStatus, bookingId]);
  return { paid: paid / 100, refunded: refunded / 100, balance: Math.max(0, total - netPaid) / 100, payment_status: paymentStatus };
}

class PaymentAdminController {
  getPayments = async (_req, res, next) => {
    try {
      const [bookingRows] = await pool.query(
        `SELECT b.id AS booking_id, b.booking_reference, b.total_amount, b.payment_status,
                b.booking_status, b.created_at AS booking_created_at,
                u.name AS customer_name, u.email AS customer_email,
                v.brand, v.model, v.registration_number,
                COALESCE(p.paid, 0) AS ledger_paid, COALESCE(p.payment_count, 0) AS payment_count,
                COALESCE(r.refunded, 0) AS ledger_refunded, COALESCE(r.refund_count, 0) AS refund_count
         FROM bookings b
         JOIN users u ON u.id = b.user_id
         JOIN vehicles v ON v.id = b.vehicle_id
         LEFT JOIN (
           SELECT booking_id, SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) AS paid, COUNT(*) AS payment_count
           FROM payments GROUP BY booking_id
         ) p ON p.booking_id = b.id
         LEFT JOIN (
           SELECT booking_id, SUM(amount) AS refunded, COUNT(*) AS refund_count
           FROM refunds GROUP BY booking_id
         ) r ON r.booking_id = b.id
         ORDER BY b.created_at DESC LIMIT 500`
      );
      const [paymentRows] = await pool.query(
        `SELECT p.id, p.booking_id, b.booking_reference, p.amount, p.payment_method AS method,
                p.transaction_reference, p.status, p.paid_at AS occurred_at, 'payment' AS transaction_type,
                u.name AS customer_name, u.email AS customer_email
         FROM payments p JOIN bookings b ON b.id = p.booking_id JOIN users u ON u.id = b.user_id
         ORDER BY p.created_at DESC LIMIT 1000`
      );
      const [refundRows] = await pool.query(
        `SELECT r.id, r.booking_id, b.booking_reference, r.amount, r.refund_method AS method,
                r.transaction_reference, 'completed' AS status, r.reason, r.refunded_at AS occurred_at,
                'refund' AS transaction_type, u.name AS customer_name, u.email AS customer_email
         FROM refunds r JOIN bookings b ON b.id = r.booking_id JOIN users u ON u.id = b.user_id
         ORDER BY r.refunded_at DESC LIMIT 1000`
      );
      const data = bookingRows.map((booking) => {
        const total = cents(booking.total_amount);
        const ledgerPaid = cents(booking.ledger_paid);
        const ledgerRefunded = cents(booking.ledger_refunded);
        // Older bookings were marked paid at creation without a payment row. Preserve that recorded booking state.
        const legacyPaid = booking.payment_count === 0 && (['paid', 'refunded'].includes(booking.payment_status) || booking.refund_count > 0) ? total : 0;
        const legacyRefunded = booking.refund_count === 0 && booking.payment_status === 'refunded' ? total : 0;
        const paid = Math.max(ledgerPaid, legacyPaid);
        const refunded = Math.max(ledgerRefunded, legacyRefunded);
        return {
          ...booking,
          total_amount: Number(booking.total_amount),
          paid_amount: paid / 100,
          refunded_amount: refunded / 100,
          balance_due: Math.max(0, total - paid) / 100,
        };
      });
      res.status(200).json({
        success: true,
        data: {
          bookings: data,
          transactions: [...paymentRows, ...refundRows].sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
        },
      });
    } catch (error) { next(error); }
  };

  recordPayment = async (req, res, next) => {
    const connection = await pool.getConnection();
    try {
      const bookingId = Number(req.params.id);
      const amount = Number(req.body.amount);
      const { payment_method: method, transaction_reference: reference = null } = req.body;
      if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ success: false, message: 'Invalid booking.' });
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(cents(amount))) return res.status(400).json({ success: false, message: 'Enter a valid payment amount.' });
      if (!methods.has(method)) return res.status(400).json({ success: false, message: 'Choose a valid payment method.' });
      if (reference !== null && (typeof reference !== 'string' || reference.length > 100)) return res.status(400).json({ success: false, message: 'Reference must be under 100 characters.' });
      await connection.beginTransaction();
      const [[booking]] = await connection.query('SELECT id, total_amount FROM bookings WHERE id = ? FOR UPDATE', [bookingId]);
      if (!booking) { await connection.rollback(); return res.status(404).json({ success: false, message: 'Booking not found.' }); }
      const [[summary]] = await connection.query(
        `SELECT (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE booking_id = ? AND status = 'completed') AS paid,
                (SELECT COALESCE(SUM(amount), 0) FROM refunds WHERE booking_id = ?) AS refunded`,
        [bookingId, bookingId]
      );
      const [[bookingStatus]] = await connection.query('SELECT payment_status FROM bookings WHERE id = ?', [bookingId]);
      const paid = cents(summary.paid);
      const refunded = cents(summary.refunded);
      const legacyPaid = paid === 0 && (['paid', 'refunded'].includes(bookingStatus.payment_status) || refunded > 0) ? cents(booking.total_amount) : 0;
      const available = cents(booking.total_amount) - Math.max(paid, legacyPaid);
      if (cents(amount) > available) { await connection.rollback(); return res.status(409).json({ success: false, message: `Payment exceeds the outstanding balance of LKR ${(Math.max(0, available) / 100).toFixed(2)}.` }); }
      await connection.execute(
        "INSERT INTO payments (booking_id, amount, payment_method, transaction_reference, status, paid_at) VALUES (?, ?, ?, ?, 'completed', NOW())",
        [bookingId, amount, method, reference?.trim() || null]
      );
      const updated = await updateBookingPaymentStatus(connection, bookingId, booking.total_amount);
      await connection.commit();
      res.status(201).json({ success: true, message: 'Payment recorded.', data: updated });
    } catch (error) {
      await connection.rollback();
      next(error);
    } finally { connection.release(); }
  };

  recordRefund = async (req, res, next) => {
    const connection = await pool.getConnection();
    try {
      const bookingId = Number(req.params.id);
      const amount = Number(req.body.amount);
      const { refund_method: method, transaction_reference: reference = null, reason } = req.body;
      if (!Number.isInteger(bookingId) || bookingId < 1) return res.status(400).json({ success: false, message: 'Invalid booking.' });
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(cents(amount))) return res.status(400).json({ success: false, message: 'Enter a valid refund amount.' });
      if (!methods.has(method)) return res.status(400).json({ success: false, message: 'Choose a valid refund method.' });
      if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) return res.status(400).json({ success: false, message: 'Enter a refund reason (500 characters max).' });
      if (reference !== null && (typeof reference !== 'string' || reference.length > 100)) return res.status(400).json({ success: false, message: 'Reference must be under 100 characters.' });
      await connection.beginTransaction();
      const [[booking]] = await connection.query('SELECT id, total_amount FROM bookings WHERE id = ? FOR UPDATE', [bookingId]);
      if (!booking) { await connection.rollback(); return res.status(404).json({ success: false, message: 'Booking not found.' }); }
      const [[summary]] = await connection.query(
        `SELECT (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE booking_id = ? AND status = 'completed') AS paid,
                (SELECT COUNT(*) FROM payments WHERE booking_id = ?) AS payment_count,
                (SELECT COALESCE(SUM(amount), 0) FROM refunds WHERE booking_id = ?) AS refunded`,
        [bookingId, bookingId, bookingId]
      );
      const [[bookingStatus]] = await connection.query('SELECT payment_status FROM bookings WHERE id = ?', [bookingId]);
      const ledgerPaid = cents(summary.paid);
      const legacyPaid = summary.payment_count === 0 && (['paid', 'refunded'].includes(bookingStatus.payment_status) || cents(summary.refunded) > 0) ? cents(booking.total_amount) : 0;
      const paid = Math.max(ledgerPaid, legacyPaid);
      const refundable = paid - cents(summary.refunded);
      if (cents(amount) > refundable) { await connection.rollback(); return res.status(409).json({ success: false, message: `Refund exceeds the refundable balance of LKR ${(Math.max(0, refundable) / 100).toFixed(2)}.` }); }
      const [[latestPayment]] = await connection.query("SELECT id FROM payments WHERE booking_id = ? AND status = 'completed' ORDER BY paid_at DESC, id DESC LIMIT 1", [bookingId]);
      await connection.execute(
        'INSERT INTO refunds (booking_id, payment_id, amount, refund_method, transaction_reference, reason, refunded_by, refunded_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())',
        [bookingId, latestPayment?.id || null, amount, method, reference?.trim() || null, reason.trim(), req.user?.id || null]
      );
      const updated = await updateBookingPaymentStatus(connection, bookingId, booking.total_amount);
      // Preserve legacy payment information when the original checkout did not write a payment row.
      if (!summary.payment_count && legacyPaid) {
        const refundedTotal = cents(summary.refunded) + cents(amount);
        const nextStatus = refundedTotal >= legacyPaid ? 'refunded' : 'partial';
        await connection.execute('UPDATE bookings SET payment_status = ? WHERE id = ?', [nextStatus, bookingId]);
        updated.paid = legacyPaid / 100;
        updated.refunded = refundedTotal / 100;
        updated.balance = Math.max(0, cents(booking.total_amount) - legacyPaid) / 100;
        updated.payment_status = nextStatus;
      }
      await connection.commit();
      res.status(201).json({ success: true, message: 'Refund recorded as sent.', data: updated });
    } catch (error) {
      await connection.rollback();
      next(error);
    } finally { connection.release(); }
  };
}

module.exports = new PaymentAdminController();

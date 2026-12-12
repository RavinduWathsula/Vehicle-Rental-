const { pool } = require('../config/database');
const notificationService = require('../services/notification.service');

class AdminController {
  /**
   * Get Dashboard Overview Stats
   */
  getDashboardStats = async (req, res, next) => {
    try {
      // 1. Booking totals & revenue
      const [revRows] = await pool.query(
        `SELECT 
           COALESCE(SUM(CASE WHEN booking_status != 'cancelled' THEN total_amount ELSE 0 END), 0) as totalRevenue,
           COUNT(*) as totalBookings,
           SUM(CASE WHEN booking_status IN ('active', 'confirmed') THEN 1 ELSE 0 END) as activeBookings,
           SUM(CASE WHEN booking_status = 'pending' THEN 1 ELSE 0 END) as pendingBookings,
           SUM(CASE WHEN booking_status = 'completed' THEN 1 ELSE 0 END) as completedBookings,
           SUM(CASE WHEN booking_status = 'cancelled' THEN 1 ELSE 0 END) as cancelledBookings
         FROM bookings`
      );
      const bSummary = revRows[0] || {};
      const totalRevenue = parseFloat(bSummary.totalRevenue) || 0;
      const totalBookings = parseInt(bSummary.totalBookings) || 0;
      const activeBookings = parseInt(bSummary.activeBookings) || 0;
      const pendingBookings = parseInt(bSummary.pendingBookings) || 0;
      const completedBookings = parseInt(bSummary.completedBookings) || 0;
      const cancelledBookings = parseInt(bSummary.cancelledBookings) || 0;

      // 2. Total Customers
      const [custRows] = await pool.query(
        "SELECT COUNT(*) as totalCustomers FROM users WHERE role = 'customer' AND deleted_at IS NULL"
      );
      const totalCustomers = parseInt(custRows[0].totalCustomers) || 0;

      // 3. Fleet Size & Status Breakdown
      const [fleetRows] = await pool.query(
        `SELECT 
           COUNT(*) as fleetSize,
           SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as availableVehicles,
           SUM(CASE WHEN status = 'rented' THEN 1 ELSE 0 END) as rentedVehicles,
           SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as maintenanceVehicles
         FROM vehicles`
      );
      const fSummary = fleetRows[0] || {};
      const fleetSize = parseInt(fSummary.fleetSize) || 0;
      const availableVehicles = parseInt(fSummary.availableVehicles) || 0;
      const rentedVehicles = parseInt(fSummary.rentedVehicles) || 0;
      const maintenanceVehicles = parseInt(fSummary.maintenanceVehicles) || 0;

      // 4. Drivers summary
      const [driverRows] = await pool.query(
        `SELECT 
           COUNT(*) as totalDrivers,
           SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as availableDrivers
         FROM drivers`
      );
      const totalDrivers = parseInt(driverRows[0]?.totalDrivers) || 0;
      const availableDrivers = parseInt(driverRows[0]?.availableDrivers) || 0;

      // 5. Recent Bookings (up to 8) with vehicle image & pickup location
      const [recentBookings] = await pool.query(
        `SELECT b.id, b.booking_reference, b.pickup_datetime, b.return_datetime, 
                b.total_amount, b.booking_status, b.payment_status, b.created_at,
                v.brand, v.model, v.registration_number,
                (SELECT vi.image_url FROM vehicle_images vi WHERE vi.vehicle_id = v.id ORDER BY vi.is_primary DESC, vi.id ASC LIMIT 1) as vehicle_image,
                pl.name as pickup_location,
                u.name as customer_name, u.email as customer_email
         FROM bookings b
         JOIN vehicles v ON b.vehicle_id = v.id
         JOIN users u ON b.user_id = u.id
         LEFT JOIN locations pl ON b.pickup_location_id = pl.id
         ORDER BY b.created_at DESC
         LIMIT 8`
      );

      // 6. 7-Day Revenue & Booking Velocity Series
      const [dailyRows] = await pool.query(
        `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') as day,
                COALESCE(SUM(CASE WHEN booking_status != 'cancelled' THEN total_amount ELSE 0 END), 0) as revenue,
                COUNT(*) as bookingsCount
         FROM bookings
         WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
         ORDER BY day ASC`
      );

      const dayMap = new Map();
      (dailyRows || []).forEach((r) => {
        dayMap.set(r.day, {
          revenue: parseFloat(r.revenue) || 0,
          bookings: parseInt(r.bookingsCount) || 0
        });
      });

      const revenueSeries = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en-US', { weekday: 'short' });
        const found = dayMap.get(key);
        revenueSeries.push({
          date: key,
          label,
          revenue: found ? found.revenue : 0,
          bookings: found ? found.bookings : 0
        });
      }

      // 7. Top Performing Vehicles
      const [topVehicles] = await pool.query(
        `SELECT v.id, v.brand, v.model, v.daily_price, v.status,
                (SELECT vi.image_url FROM vehicle_images vi WHERE vi.vehicle_id = v.id ORDER BY vi.is_primary DESC, vi.id ASC LIMIT 1) as vehicle_image,
                COUNT(b.id) as bookingCount,
                COALESCE(SUM(CASE WHEN b.booking_status != 'cancelled' THEN b.total_amount ELSE 0 END), 0) as revenue
         FROM vehicles v
         LEFT JOIN bookings b ON v.id = b.vehicle_id
         GROUP BY v.id
         ORDER BY revenue DESC, bookingCount DESC
         LIMIT 4`
      );

      // 8. Maintenance Watchlist
      const [maintenanceWatch] = await pool.query(
        `SELECT m.id, m.maintenance_type, m.start_date, m.status, m.cost,
                v.brand, v.model, v.registration_number
         FROM maintenance m
         JOIN vehicles v ON m.vehicle_id = v.id
         WHERE m.status IN ('scheduled', 'in_progress')
         ORDER BY m.start_date ASC
         LIMIT 3`
      );

      res.status(200).json({
        success: true,
        data: {
          stats: {
            totalRevenue,
            totalBookings,
            activeBookings,
            pendingBookings,
            completedBookings,
            cancelledBookings,
            totalCustomers,
            fleetSize,
            availableVehicles,
            rentedVehicles,
            maintenanceVehicles,
            totalDrivers,
            availableDrivers
          },
          recentBookings,
          revenueSeries,
          topVehicles,
          maintenanceWatch
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get All Customers with booking summary
   */
  getCustomers = async (req, res, next) => {
    try {
      const [customers] = await pool.query(
        `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.created_at,
                COUNT(b.id) as total_bookings,
                COALESCE(SUM(CASE WHEN b.booking_status != 'cancelled' THEN b.total_amount ELSE 0 END), 0) as total_spent
         FROM users u
         LEFT JOIN bookings b ON u.id = b.user_id
         WHERE u.role = 'customer' AND u.deleted_at IS NULL
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      );

      res.status(200).json({
        success: true,
        data: customers
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update Customer Status (active / suspended / inactive)
   */
  updateCustomerStatus = async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      if (!['active', 'suspended', 'inactive'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }

      await pool.query('UPDATE users SET status = ? WHERE id = ? AND role = ?', [status, id, 'customer']);

      await notificationService.createNotification(id, {
        title: 'Account Status Updated',
        message: `Your DriveX account status has been updated to ${status.toUpperCase()}.`,
        type: 'system'
      });

      res.status(200).json({
        success: true,
        message: 'Customer status updated successfully.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete Customer
   */
  deleteCustomer = async (req, res, next) => {
    try {
      const { id } = req.params;
      const [result] = await pool.query(
        `UPDATE users
         SET name = ?, email = ?, phone = NULL, status = 'inactive', deleted_at = CURRENT_TIMESTAMP
         WHERE id = ? AND role = 'customer' AND deleted_at IS NULL`,
        [`Deleted Customer #${id}`, `deleted-customer-${id}@deleted.invalid`, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Customer account was not found.' });
      }
      res.status(200).json({
        success: true,
        message: 'Customer account deleted. Booking and payment history was retained.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Drivers
   */
  getDrivers = async (req, res, next) => {
    try {
      const [drivers] = await pool.query(
        'SELECT * FROM drivers ORDER BY created_at DESC'
      );
      res.status(200).json({
        success: true,
        data: drivers
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Create Driver
   */
  createDriver = async (req, res, next) => {
    try {
      const { name, phone, license_number, license_expiry, status = 'available', profile_image } = req.body;
      if (!name || !phone || !license_number) {
        return res.status(400).json({ success: false, message: 'Name, phone, and license number are required.' });
      }

      const expiry = license_expiry || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const [result] = await pool.query(
        'INSERT INTO drivers (name, phone, license_number, license_expiry, status, profile_image) VALUES (?, ?, ?, ?, ?, ?)',
        [name, phone, license_number, expiry, status, profile_image || null]
      );

      const [newDriver] = await pool.query('SELECT * FROM drivers WHERE id = ?', [result.insertId]);

      res.status(201).json({
        success: true,
        message: 'Driver added successfully.',
        data: newDriver[0]
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete Driver
   */
  deleteDriver = async (req, res, next) => {
    try {
      const { id } = req.params;
      await pool.query('DELETE FROM drivers WHERE id = ?', [id]);
      res.status(200).json({
        success: true,
        message: 'Driver deleted successfully.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update Driver
   */
  updateDriver = async (req, res, next) => {
    try {
      const { id } = req.params;
      const { name, phone, license_number, license_expiry, status, profile_image } = req.body;

      const fields = [];
      const values = [];

      if (name !== undefined) { fields.push('name = ?'); values.push(name); }
      if (phone !== undefined) { fields.push('phone = ?'); values.push(phone); }
      if (license_number !== undefined) { fields.push('license_number = ?'); values.push(license_number); }
      if (license_expiry !== undefined) { fields.push('license_expiry = ?'); values.push(license_expiry); }
      if (status !== undefined) { fields.push('status = ?'); values.push(status); }
      if (profile_image !== undefined) { fields.push('profile_image = ?'); values.push(profile_image); }

      if (fields.length === 0) {
        return res.status(400).json({ success: false, message: 'No fields to update' });
      }

      values.push(id);
      await pool.query(`UPDATE drivers SET ${fields.join(', ')} WHERE id = ?`, values);

      const [updated] = await pool.query('SELECT * FROM drivers WHERE id = ?', [id]);
      res.status(200).json({
        success: true,
        message: 'Driver updated successfully.',
        data: updated[0]
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Maintenance Records
   */
  getMaintenance = async (req, res, next) => {
    try {
      const [records] = await pool.query(
        `SELECT m.*, v.brand, v.model, v.registration_number
         FROM maintenance m
         JOIN vehicles v ON m.vehicle_id = v.id
         ORDER BY m.created_at DESC`
      );
      res.status(200).json({
        success: true,
        data: records
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Create Maintenance Record
   */
  createMaintenance = async (req, res, next) => {
    try {
      const { vehicle_id, maintenance_type, description, start_date, end_date, cost, status = 'scheduled', notes } = req.body;
      if (!vehicle_id || !maintenance_type || !start_date) {
        return res.status(400).json({ success: false, message: 'Vehicle, maintenance type, and start date are required.' });
      }

      const [result] = await pool.query(
        `INSERT INTO maintenance (vehicle_id, maintenance_type, description, start_date, end_date, cost, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [vehicle_id, maintenance_type, description || '', start_date, end_date || null, cost || 0, status, notes || '']
      );

      // If scheduled or in_progress, update vehicle status to maintenance
      if (status === 'in_progress') {
        await pool.query("UPDATE vehicles SET status = 'maintenance' WHERE id = ?", [vehicle_id]);
      }

      const [newRecord] = await pool.query(
        `SELECT m.*, v.brand, v.model, v.registration_number
         FROM maintenance m
         JOIN vehicles v ON m.vehicle_id = v.id
         WHERE m.id = ?`,
        [result.insertId]
      );

      const rec = newRecord[0];
      if (rec) {
        await notificationService.notifyAdmins({
          title: 'Maintenance Scheduled',
          message: `${rec.brand} ${rec.model} (${rec.registration_number}) scheduled for ${rec.maintenance_type}.`,
          type: 'system'
        });
      }

      res.status(201).json({
        success: true,
        message: 'Maintenance scheduled successfully.',
        data: rec
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update Maintenance Status
   */
  updateMaintenanceStatus = async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      await pool.query('UPDATE maintenance SET status = ? WHERE id = ?', [status, id]);

      const [rec] = await pool.query(
        `SELECT m.vehicle_id, v.brand, v.model, v.registration_number
         FROM maintenance m
         JOIN vehicles v ON m.vehicle_id = v.id
         WHERE m.id = ?`,
        [id]
      );

      // If completed, check if vehicle can be restored to available
      if (status === 'completed' && rec.length > 0) {
        await pool.query("UPDATE vehicles SET status = 'available' WHERE id = ?", [rec[0].vehicle_id]);
      }

      if (rec.length > 0) {
        await notificationService.notifyAdmins({
          title: `Maintenance ${String(status).replace('_', ' ').toUpperCase()}`,
          message: `${rec[0].brand} ${rec[0].model} (${rec[0].registration_number}) maintenance marked as ${status}.`,
          type: 'system'
        });
      }

      res.status(200).json({
        success: true,
        message: 'Maintenance record updated successfully.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete Maintenance Record
   */
  deleteMaintenance = async (req, res, next) => {
    try {
      const { id } = req.params;
      await pool.query('DELETE FROM maintenance WHERE id = ?', [id]);
      res.status(200).json({
        success: true,
        message: 'Maintenance record deleted successfully.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete Booking
   */
  deleteBooking = async (req, res, next) => {
    try {
      const { id } = req.params;
      await pool.query('DELETE FROM booking_extras WHERE booking_id = ?', [id]);
      await pool.query('DELETE FROM bookings WHERE id = ?', [id]);
      res.status(200).json({
        success: true,
        message: 'Booking deleted successfully.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get Reports Summary
   */
  getReports = async (req, res, next) => {
    try {
      // 1. Overall Totals
      const [rev] = await pool.query(
        "SELECT COALESCE(SUM(total_amount), 0) as totalRevenue, COUNT(*) as totalBookings FROM bookings WHERE booking_status != 'cancelled'"
      );

      // 2. Status Breakdown
      const [statusBreakdown] = await pool.query(
        "SELECT booking_status, COUNT(*) as count FROM bookings GROUP BY booking_status"
      );

      // 3. Fleet Status Breakdown
      const [fleetBreakdown] = await pool.query(
        "SELECT status, COUNT(*) as count FROM vehicles GROUP BY status"
      );

      // 4. Top Vehicles by bookings
      const [topVehicles] = await pool.query(
        `SELECT v.id, v.brand, v.model, v.daily_price, COUNT(b.id) as bookingCount, COALESCE(SUM(b.total_amount), 0) as totalRevenue
         FROM vehicles v
         LEFT JOIN bookings b ON v.id = b.vehicle_id AND b.booking_status != 'cancelled'
         GROUP BY v.id
         ORDER BY bookingCount DESC
         LIMIT 5`
      );

      res.status(200).json({
        success: true,
        data: {
          totalRevenue: parseFloat(rev[0].totalRevenue) || 0,
          totalBookings: parseInt(rev[0].totalBookings) || 0,
          statusBreakdown,
          fleetBreakdown,
          topVehicles
        }
      });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new AdminController();

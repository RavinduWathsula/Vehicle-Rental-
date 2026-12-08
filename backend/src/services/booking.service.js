const bookingModel = require('../models/booking.model');
const vehicleModel = require('../models/vehicle.model');
const { pool } = require('../config/database'); // For querying extras
const CONSTANTS = require('../config/constants');
const notificationService = require('./notification.service');

class BookingService {
  /**
   * Calculate rental duration in whole days (minimum 1 day)
   */
  _calculateDurationInDays(start, end) {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffTime = Math.abs(endDate - startDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    return diffDays > 0 ? diffDays : 1;
  }

  /**
   * Main Create Booking Logic
   */
  async createBooking(userId, payload) {
    const { 
      vehicle_id, 
      driver_id, 
      pickup_location_id, 
      return_location_id, 
      pickup_datetime, 
      return_datetime, 
      extras 
    } = payload;

    // 1. Check Vehicle exists and is active
    const vehicle = await vehicleModel.findById(vehicle_id);
    if (!vehicle || vehicle.status === 'inactive') {
      const error = new Error('Vehicle is not available for booking.');
      error.statusCode = 400;
      throw error;
    }

    const resolvedVehicleId = vehicle.id;

    // 2. Check Overlaps (Bookings, Maintenance, Driver)
    const overlapCheck = await bookingModel.findOverlaps(resolvedVehicleId, driver_id, pickup_datetime, return_datetime);
    if (overlapCheck.conflict) {
      const error = new Error(`Scheduling conflict detected: ${overlapCheck.type}`);
      error.statusCode = 409;
      throw error;
    }

    // 3. Calculation Engine
    const pricing = await this.calculatePrice({
      vehicle_id: resolvedVehicleId,
      driver_id,
      pickup_datetime,
      return_datetime,
      extras
    });

    // 4. Assemble Data
    const bookingData = {
      user_id: userId,
      vehicle_id: resolvedVehicleId,
      driver_id: driver_id || null,
      pickup_location_id: pickup_location_id || 1,
      return_location_id: return_location_id || 1,
      pickup_datetime,
      return_datetime,
      vehicle_amount: pricing.vehicle_amount,
      driver_amount: pricing.driver_amount,
      extras_amount: pricing.extras_amount,
      discount_amount: pricing.discount_amount,
      tax_amount: pricing.tax_amount,
      total_amount: pricing.total_amount,
      booking_status: 'confirmed',
      payment_status: 'paid'
    };

    // 5. Transactional Insert
    const created = await bookingModel.createBooking(bookingData, pricing.bookingExtrasData);

    // 6. Emit live notifications to customer and admins
    const ref = created?.booking_reference || `DX-${created?.id}`;
    const carLabel = `${created?.vehicle_brand || vehicle.brand || ''} ${created?.vehicle_model || vehicle.model || ''}`.trim();
    const formattedTotal = Number(created?.total_amount || pricing.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    await notificationService.createNotification(userId, {
      title: `Booking Confirmed (${ref})`,
      message: `Your reservation for ${carLabel} is confirmed. Total: LKR ${formattedTotal}.`,
      type: 'booking'
    });

    await notificationService.notifyAdmins({
      title: `New Reservation (${ref})`,
      message: `${created?.customer_name || 'A customer'} booked ${carLabel} for LKR ${formattedTotal}.`,
      type: 'booking'
    });

    return created;
  }

  /**
   * Calculate Booking Price dynamically without creating a booking
   */
  async calculatePrice(payload) {
    const { vehicle_id, driver_id, pickup_datetime, return_datetime, extras } = payload;
    
    const vehicle = await vehicleModel.findById(vehicle_id);
    if (!vehicle) {
      const error = new Error('Vehicle not found.');
      error.statusCode = 404;
      throw error;
    }

    const rentalDays = this._calculateDurationInDays(pickup_datetime, return_datetime);
    
    // Vehicle Price
    const vehicle_amount = vehicle.daily_price * rentalDays;
    
    // Driver Price
    let driver_amount = 0;
    if (driver_id) {
      driver_amount = CONSTANTS.DRIVER_DAILY_RATE * rentalDays;
    }

    // Extras Price
    let extras_amount = 0;
    const bookingExtrasData = [];
    
    if (extras && extras.length > 0) {
      const extraIds = extras.map(e => e.extra_id || e);
      const [extrasDB] = await pool.query(
        'SELECT id, price, pricing_type FROM extras WHERE id IN (?) AND status = "active"',
        [extraIds]
      );

      extras.forEach(reqExtra => {
        const extraId = typeof reqExtra === 'object' ? reqExtra.extra_id : reqExtra;
        const dbExtra = extrasDB.find(e => e.id === extraId);
        
        if (dbExtra) {
          const qty = typeof reqExtra === 'object' ? (reqExtra.quantity || 1) : 1;
          const cost = dbExtra.pricing_type === 'per_day' 
                        ? (dbExtra.price * qty * rentalDays)
                        : (dbExtra.price * qty);
          
          extras_amount += cost;
          
          bookingExtrasData.push({
            extra_id: dbExtra.id,
            quantity: qty,
            price: dbExtra.price
          });
        }
      });
    }

    const discount_amount = 0;
    const subtotal = vehicle_amount + driver_amount + extras_amount - discount_amount;
    const tax_amount = parseFloat((subtotal * CONSTANTS.TAX_RATE).toFixed(2));
    const total_amount = subtotal + tax_amount;

    return {
      rentalDays,
      vehicle_amount,
      driver_amount,
      extras_amount,
      discount_amount,
      tax_amount,
      total_amount,
      bookingExtrasData
    };
  }


  async getMyBookings(userId, query) {
    const limit = query.limit || 10;
    const offset = query.page ? (query.page - 1) * limit : 0;
    return await bookingModel.findByUserId(userId, limit, offset);
  }

  async getAdminBookings(query) {
    const limit = query.limit || 10;
    const offset = query.page ? (query.page - 1) * limit : 0;
    return await bookingModel.findAllAdmin(limit, offset);
  }

  async getBookingById(id, userId, userRole) {
    const booking = await bookingModel.findById(id);
    if (!booking) {
      const error = new Error('Booking not found.');
      error.statusCode = 404;
      throw error;
    }

    // Security check: Only owner or admin/staff can view
    if (booking.user_id !== userId && userRole === 'customer') {
      const error = new Error('Unauthorized to view this booking.');
      error.statusCode = 403;
      throw error;
    }

    return booking;
  }

  async cancelBooking(id, userId, userRole) {
    const booking = await this.getBookingById(id, userId, userRole);

    // Validate state transition
    if (['active', 'completed', 'cancelled'].includes(booking.booking_status)) {
      const error = new Error(`Cannot cancel a booking that is ${booking.booking_status}.`);
      error.statusCode = 400;
      throw error;
    }

    const updated = await bookingModel.updateStatus(id, { booking_status: 'cancelled' });
    const ref = booking.booking_reference || `BK-${id}`;
    const carLabel = `${booking.vehicle_brand || ''} ${booking.vehicle_model || ''}`.trim();

    await notificationService.createNotification(booking.user_id, {
      title: `Booking Cancelled (${ref})`,
      message: `Your reservation for ${carLabel} has been cancelled.`,
      type: 'booking'
    });

    await notificationService.notifyAdmins({
      title: `Reservation Cancelled (${ref})`,
      message: `${booking.customer_name || 'Customer'} cancelled ${carLabel} (${ref}).`,
      type: 'booking'
    });

    return updated;
  }

  async adminUpdateStatus(id, updateData) {
    const booking = await bookingModel.findById(id);
    if (!booking) {
      const error = new Error('Booking not found.');
      error.statusCode = 404;
      throw error;
    }

    // A real system would have strict FSM (Finite State Machine) validation here.
    // For now, we allow the admin to force update status.
    const updated = await bookingModel.updateStatus(id, updateData);
    const ref = booking.booking_reference || `BK-${id}`;
    const carLabel = `${booking.vehicle_brand || ''} ${booking.vehicle_model || ''}`.trim();
    const nextStatus = updateData.booking_status || booking.booking_status;

    await notificationService.createNotification(booking.user_id, {
      title: `Booking Status Updated (${ref})`,
      message: `Your reservation for ${carLabel} is now marked as ${String(nextStatus).toUpperCase()}.`,
      type: 'booking'
    });

    return updated;
  }
}

module.exports = new BookingService();

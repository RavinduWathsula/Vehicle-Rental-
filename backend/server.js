require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { testConnection } = require('./src/config/database');
const { errorHandler, notFoundHandler } = require('./src/middleware/errorMiddleware');

// Route imports
const healthRoutes = require('./src/routes/health.routes');
// TODO: Import other routes as they are built
const authRoutes = require('./src/routes/auth.routes');
// const userRoutes = require('./src/routes/user.routes');
const vehicleRoutes = require('./src/routes/vehicle.routes');
// const categoryRoutes = require('./src/routes/category.routes');
const bookingRoutes = require('./src/routes/booking.routes');
// const driverRoutes = require('./src/routes/driver.routes');
// const extraRoutes = require('./src/routes/extra.routes');
// const locationRoutes = require('./src/routes/location.routes');
// const paymentRoutes = require('./src/routes/payment.routes');
// const maintenanceRoutes = require('./src/routes/maintenance.routes');
// const reviewRoutes = require('./src/routes/review.routes');
// const couponRoutes = require('./src/routes/coupon.routes');
const notificationRoutes = require('./src/routes/notification.routes');
const adminRoutes = require('./src/routes/admin.routes');
const supportRoutes = require('./src/routes/support.routes');
const reviewRoutes = require('./src/routes/review.routes');

const app = express();

// --- Middleware ---
// Enable CORS for client application
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || /^https?:\/\/localhost(:\d+)?$/.test(origin) || /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

// Parse JSON bodies
app.use(express.json({ limit: '12mb' }));

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true }));

// HTTP Request logging (Development)
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// --- Routes ---
app.use('/api/health', healthRoutes);

// Stubbed routes for future implementation
app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
app.use('/api/vehicles', vehicleRoutes);
// app.use('/api/categories', categoryRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/reviews', reviewRoutes);

app.get('/api/drivers', async (req, res, next) => {
  try {
    const { pool } = require('./src/config/database');
    const [rows] = await pool.query('SELECT id, name, phone, license_number, status, profile_image FROM drivers WHERE status = "available" ORDER BY name ASC');
    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

app.get('/api/drivers/:id', async (req, res, next) => {
  try {
    const { pool } = require('./src/config/database');
    const [rows] = await pool.query('SELECT id, name, phone, license_number, status, profile_image FROM drivers WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Driver not found' });
    res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

app.get('/api/extras', async (req, res, next) => {
  try {
    const { pool } = require('./src/config/database');
    const [rows] = await pool.query('SELECT * FROM extras WHERE status = "active"');
    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

app.get('/api/locations', async (req, res, next) => {
  try {
    const { pool } = require('./src/config/database');
    const [rows] = await pool.query('SELECT * FROM locations WHERE status = "active"');
    res.status(200).json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

// --- Error Handling ---
// Catch-all for 404 Not Found
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

// --- Server Initialization ---
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Test database connection before starting the server
    const isDbConnected = await testConnection();
    if (!isDbConnected) {
      console.warn('⚠️ Server starting without database connection.');
    }

    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const { authenticateUser } = require('../middleware/authMiddleware');

router.get('/vehicle/:vehicleId', reviewController.getVehicleReviews);
router.get('/mine', authenticateUser, reviewController.getMyReviews);
router.post('/', authenticateUser, (req, res, next) => {
  if (req.user?.role !== 'customer') return res.status(403).json({ success: false, message: 'Customer access required.' });
  next();
}, reviewController.createReview);

module.exports = router;

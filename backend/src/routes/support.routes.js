const express = require('express');
const router = express.Router();
const supportController = require('../controllers/support.controller');
const { authenticateUser } = require('../middleware/authMiddleware');

router.use(authenticateUser);
router.use((req, res, next) => {
  if (req.user?.role !== 'customer') return res.status(403).json({ success: false, message: 'Customer access required.' });
  next();
});

router.get('/mine', supportController.getCustomerTickets);
router.post('/', supportController.createCustomerTicket);
router.post('/:id/messages', supportController.replyAsCustomer);

module.exports = router;

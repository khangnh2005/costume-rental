const express = require('express');
const router = express.Router();
const orderController = require('../../controllers/client/order.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

// Webhook nhận biến động số dư từ cổng thanh toán (SePay / Casso / VietQR)
router.post('/payment-webhook', orderController.paymentWebhook);

// Tất cả các route đơn hàng của khách đều yêu cầu đăng nhập
router.use(authMiddleware.requireAuth);

router.post('/', orderController.createOrder);
router.get('/my-orders', orderController.getMyOrders);
router.get('/detail/:id', orderController.getOrderDetail);
router.get('/:id/payment-status', orderController.getPaymentStatus);
router.post('/:id/refresh-qr', orderController.refreshPaymentQr);
router.put('/cancel/:id', orderController.cancelOrder);

module.exports = router;

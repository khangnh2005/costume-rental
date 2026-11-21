const express = require('express');
const router = express.Router();
const orderController = require('../../controllers/client/order.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

// Tất cả các route đơn hàng của khách đều yêu cầu đăng nhập
router.use(authMiddleware.requireAuth);

router.post('/', orderController.createOrder);
router.get('/my-orders', orderController.getMyOrders);
router.get('/detail/:id', orderController.getOrderDetail);
router.put('/cancel/:id', orderController.cancelOrder);

module.exports = router;

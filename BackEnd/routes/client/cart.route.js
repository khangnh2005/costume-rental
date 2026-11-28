const express = require('express');
const router = express.Router();
const cartController = require('../../controllers/client/cart.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

// Tất cả route giỏ thuê đều yêu cầu đăng nhập
router.use(authMiddleware.requireAuth);

router.get('/', cartController.getCart);
router.post('/items', cartController.addToCart);
router.put('/items', cartController.updateCartItem);
router.delete('/items', cartController.removeFromCart);
router.delete('/', cartController.clearCart);
router.post('/sync', cartController.syncCart);

module.exports = router;

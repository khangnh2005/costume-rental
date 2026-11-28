const express = require('express');
const router = express.Router();
const orderController = require('../../controllers/admin/order.controller');

// [GET] /admin/orders
router.get('/', orderController.index);

// [GET] /admin/orders/detail/:id
router.get('/detail/:id', orderController.detail);

// [PATCH] /admin/orders/update-status/:id
router.patch('/update-status/:id', orderController.updateStatus);

// [PATCH] /admin/orders/update-payment/:id
router.patch('/update-payment/:id', orderController.updatePayment);

// [PATCH] /admin/orders/delete/:id
router.patch('/delete/:id', orderController.deleteItem);

module.exports = router;

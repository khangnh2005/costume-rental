const express = require('express');
const router = express.Router();
const notificationController = require('../../controllers/client/notification.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

router.use(authMiddleware.requireAuth);

router.get('/', notificationController.getMyNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', notificationController.markAsRead);

module.exports = router;

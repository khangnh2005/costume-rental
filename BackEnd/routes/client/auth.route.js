const express = require('express');
const router = express.Router();
const authController = require('../../controllers/client/auth.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/user-info', authController.getUserInfo);
router.put('/update-profile', authMiddleware.requireAuth, authController.updateProfile);
router.put('/change-password', authMiddleware.requireAuth, authController.changePassword);

module.exports = router;

const express = require('express');
const router = express.Router();
const authController = require('../../controllers/client/auth.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');
const validate = require('../../validates/client/auth.validate');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/user-info', authController.getUserInfo);
router.put('/update-profile', authMiddleware.requireAuth, authController.updateProfile);
router.put('/change-password', authMiddleware.requireAuth, authController.changePassword);

router.get('/password/forgot', authController.forgotPassword);
router.post(
  '/password/forgot',
  validate.forgotPasswordPost,
  authController.forgotPasswordPost
);
router.get('/password/otp', authController.otpPassword);
router.post('/password/otp', authController.otpPasswordPost);
router.get('/password/reset', authController.resetPassword);
router.post(
  '/password/reset',
  validate.confirmPasswordPost,
  authController.resetPasswordPost
);

module.exports = router;

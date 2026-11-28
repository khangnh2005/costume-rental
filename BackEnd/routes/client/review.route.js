const express = require('express');
const router = express.Router();
const reviewController = require('../../controllers/client/review.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

// Public routes
router.get('/top', reviewController.getTopReviews);
router.get('/costume/:costumeId', reviewController.getCostumeReviews);

// Protected routes (cần đăng nhập)
router.get('/my-reviews', authMiddleware.requireAuth, reviewController.getMyReviews);
router.post('/', authMiddleware.requireAuth, reviewController.createReview);

module.exports = router;

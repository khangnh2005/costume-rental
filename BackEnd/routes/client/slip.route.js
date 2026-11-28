const express = require('express');
const router = express.Router();
const slipController = require('../../controllers/client/slip.controller');
const authMiddleware = require('../../middlewares/client/auth.middleware');

router.use(authMiddleware.requireAuth);

router.get('/my-slips', slipController.getMySlips);
router.get('/detail/:id', slipController.getSlipDetail);

module.exports = router;

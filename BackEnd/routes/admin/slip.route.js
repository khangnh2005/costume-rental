const express = require('express');
const router = express.Router();
const slipController = require('../../controllers/admin/slip.controller');

router.get('/', slipController.index);
router.get('/detail/:id', slipController.detail);
router.post('/return/:orderId', slipController.issueReturnSlip);

module.exports = router;

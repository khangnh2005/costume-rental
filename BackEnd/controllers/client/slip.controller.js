const RentalSlip = require('../../models/client/slip.model');

// [GET] /client/slips/my-slips
module.exports.getMySlips = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type } = req.query;

    const query = { userId, deleted: false };
    if (type === 'RENTAL' || type === 'RETURN') {
      query.slipType = type;
    }

    const slips = await RentalSlip.find(query).sort({ createdAt: -1 }).lean();

    res.json({
      success: true,
      data: slips,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách phiếu: ' + error.message,
    });
  }
};

// [GET] /client/slips/detail/:id
module.exports.getSlipDetail = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const query = { userId, deleted: false };
    if (id.startsWith('PT-') || id.startsWith('PTR-')) {
      query.slipCode = id;
    } else {
      query._id = id;
    }

    const slip = await RentalSlip.findOne(query).lean();
    if (!slip) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy phiếu',
      });
    }

    res.json({
      success: true,
      data: slip,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy chi tiết phiếu: ' + error.message,
    });
  }
};

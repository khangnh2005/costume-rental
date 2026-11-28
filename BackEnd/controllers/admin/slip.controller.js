const RentalSlip = require('../../models/admin/slip.model');
const RentalOrder = require('../../models/admin/order.model');
const { createReturnSlipForOrder } = require('../../helpers/slipHelper');

// [GET] /admin/slips
module.exports.index = async (req, res) => {
  try {
    const { type, keyword } = req.query;

    const query = { deleted: false };
    if (type === 'RENTAL' || type === 'RETURN') {
      query.slipType = type;
    }

    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), 'i');
      query.$or = [
        { slipCode: regex },
        { orderCode: regex },
        { 'customerSnapshot.fullName': regex },
        { 'customerSnapshot.phone': regex },
      ];
    }

    const [slips, rentalCount, returnCount] = await Promise.all([
      RentalSlip.find(query)
        .populate('userId', 'fullName email phone')
        .sort({ createdAt: -1 })
        .lean(),
      RentalSlip.countDocuments({ deleted: false, slipType: 'RENTAL' }),
      RentalSlip.countDocuments({ deleted: false, slipType: 'RETURN' }),
    ]);

    res.json({
      success: true,
      data: slips,
      summary: {
        ALL: rentalCount + returnCount,
        RENTAL: rentalCount,
        RETURN: returnCount,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách phiếu thuê/trả: ' + error.message,
    });
  }
};

// [GET] /admin/slips/detail/:id
module.exports.detail = async (req, res) => {
  try {
    const { id } = req.params;
    const query = { deleted: false };
    if (id.startsWith('PT-') || id.startsWith('PTR-')) {
      query.slipCode = id;
    } else {
      query._id = id;
    }

    const slip = await RentalSlip.findOne(query)
      .populate('userId', 'fullName email phone address')
      .lean();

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

// [POST] /admin/slips/return/:orderId
module.exports.issueReturnSlip = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { returnCondition = '', notes = '' } = req.body || {};

    const order = await RentalOrder.findOne({
      _id: orderId,
      deleted: false,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn hàng',
      });
    }

    if (order.orderStatus !== 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể lập & gửi phiếu trả khi đơn hàng đã hoàn tất thủ tục thuê!',
      });
    }

    const { slip, created } = await createReturnSlipForOrder(order, {
      issuedBy: 'Admin HK Outfit',
      returnCondition,
      notes,
      notifyUser: true,
    });

    res.status(created ? 201 : 200).json({
      success: true,
      message: created
        ? `Đã lập phiếu trả ${slip.slipCode} và gửi thông báo về trang chủ cho khách hàng!`
        : `Phiếu trả ${slip.slipCode} đã tồn tại cho đơn hàng này.`,
      data: slip,
      created,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi khi lập phiếu trả: ' + error.message,
    });
  }
};

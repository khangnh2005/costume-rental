const User = require('../../models/client/user.model');
const RentalOrder = require('../../models/client/order.model');

const SAFE_USER_FIELDS = '-password -tokenUser';

// [GET] /admin/users
module.exports.index = async (req, res) => {
  try {
    const { keyword, role, status } = req.query;

    const query = { deleted: false };

    if (role && role !== 'all') {
      query.role = role;
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), 'i');
      query.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
      ];
    }

    const users = await User.find(query)
      .select(SAFE_USER_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    // Đếm số lượng đơn thuê của từng người dùng
    const userIds = users.map((u) => u._id);
    const orderStats = await RentalOrder.aggregate([
      {
        $match: {
          userId: { $in: userIds },
          deleted: false,
        },
      },
      {
        $group: {
          _id: '$userId',
          orderCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [
                { $ne: ['$orderStatus', 'CANCELLED'] },
                '$pricing.totalRental',
                0,
              ],
            },
          },
        },
      },
    ]);

    const statMap = {};
    orderStats.forEach((stat) => {
      statMap[stat._id.toString()] = {
        orderCount: stat.orderCount || 0,
        totalSpent: stat.totalSpent || 0,
      };
    });

    const data = users.map((user) => {
      const stats = statMap[user._id.toString()] || { orderCount: 0, totalSpent: 0 };
      return {
        ...user,
        orderCount: stats.orderCount,
        totalSpent: stats.totalSpent,
      };
    });

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách người dùng: ' + error.message,
    });
  }
};

// [GET] /admin/users/detail/:id
module.exports.detail = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findOne({
      _id: id,
      deleted: false,
    })
      .select(SAFE_USER_FIELDS)
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy người dùng',
      });
    }

    const orders = await RentalOrder.find({
      userId: id,
      deleted: false,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: {
        ...user,
        orders,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy thông tin người dùng: ' + error.message,
    });
  }
};

// [POST] /admin/users/create
module.exports.createPost = async (req, res) => {
  try {
    const { fullName, email, phone, password, address, role, status } = req.body;

    if (!fullName || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Họ và tên không được để trống',
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email không được để trống',
      });
    }

    if (!phone || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Số điện thoại không được để trống',
      });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu phải có ít nhất 6 ký tự',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({
      email: normalizedEmail,
      deleted: false,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email này đã tồn tại trong hệ thống',
      });
    }

    const validRole = ['client', 'admin'].includes(role) ? role : 'client';
    const validStatus = ['active', 'inactive'].includes(status) ? status : 'active';

    const newUser = new User({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password,
      address: address ? address.trim() : '',
      role: validRole,
      status: validStatus,
    });

    await newUser.save();

    const userResponse = await User.findById(newUser._id)
      .select(SAFE_USER_FIELDS)
      .lean();

    res.status(201).json({
      success: true,
      message: 'Tạo người dùng thành công',
      data: userResponse,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi khi tạo người dùng: ' + error.message,
    });
  }
};

// [PATCH] /admin/users/edit/:id
module.exports.editPatch = async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, email, phone, password, address, role, status } = req.body;

    const user = await User.findOne({
      _id: id,
      deleted: false,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy người dùng',
      });
    }

    if (!fullName || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Họ và tên không được để trống',
      });
    }

    if (!phone || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Số điện thoại không được để trống',
      });
    }

    if (email && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== user.email) {
        const existingEmail = await User.findOne({
          email: normalizedEmail,
          deleted: false,
          _id: { $ne: id },
        });
        if (existingEmail) {
          return res.status(400).json({
            success: false,
            message: 'Email này đã được sử dụng bởi tài khoản khác',
          });
        }
        user.email = normalizedEmail;
      }
    }

    user.fullName = fullName.trim();
    user.phone = phone.trim();
    user.address = address !== undefined ? String(address).trim() : user.address;

    if (role && ['client', 'admin'].includes(role)) {
      user.role = role;
    }

    if (status && ['active', 'inactive'].includes(status)) {
      user.status = status;
    }

    if (password && password.trim()) {
      if (password.trim().length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Mật khẩu mới phải có ít nhất 6 ký tự',
        });
      }
      user.password = password.trim();
    }

    await user.save();

    const updatedUser = await User.findById(user._id)
      .select(SAFE_USER_FIELDS)
      .lean();

    res.json({
      success: true,
      message: 'Cập nhật thông tin người dùng thành công',
      data: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật người dùng: ' + error.message,
    });
  }
};

// [PATCH] /admin/users/change-status/:id
module.exports.changeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Trạng thái không hợp lệ',
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: id, deleted: false },
      { status },
      { new: true }
    )
      .select(SAFE_USER_FIELDS)
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy người dùng',
      });
    }

    res.json({
      success: true,
      message:
        status === 'active'
          ? 'Đã mở khóa tài khoản người dùng'
          : 'Đã khóa tài khoản người dùng',
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật trạng thái người dùng: ' + error.message,
    });
  }
};

// [PATCH] /admin/users/delete/:id
module.exports.deleteItem = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await User.updateOne(
      { _id: id, deleted: false },
      { deleted: true }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy người dùng để xóa',
      });
    }

    res.json({
      success: true,
      message: 'Xóa người dùng thành công',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi khi xóa người dùng: ' + error.message,
    });
  }
};

const User = require('../../models/client/user.model');

module.exports.requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader) {
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
      } else {
        token = authHeader;
      }
    } else if (req.headers['token-user']) {
      token = req.headers['token-user'];
    } else if (req.query && req.query.tokenUser) {
      token = req.query.tokenUser;
    } else if (req.body && req.body.tokenUser) {
      token = req.body.tokenUser;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để tiếp tục!',
      });
    }

    const user = await User.findOne({
      tokenUser: token,
      deleted: false,
      status: 'active',
    }).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn!',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi xác thực người dùng: ' + error.message,
    });
  }
};

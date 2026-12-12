const User = require('../../models/client/user.model');
const ForgotPassword = require('../../models/client/forgot-password.model');
const generateHelper = require('../../helpers/generate');
const sendMailHelper = require('../../helpers/sendMail');
const { extractTokenUser } = require('../../validates/client/auth.validate');

// [POST] /client/auth/register
module.exports.register = async (req, res) => {
  try {
    const { fullName, email, phone, password, address } = req.body;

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

    // Kiểm tra email đã tồn tại hay chưa
    const existingUser = await User.findOne({
      email: email.trim().toLowerCase(),
      deleted: false,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email này đã được sử dụng. Vui lòng chọn email khác!',
      });
    }

    const newUser = new User({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password: password,
      address: address ? address.trim() : '',
      role: 'client',
      status: 'active',
    });

    await newUser.save();

    res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công!',
      data: {
        id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        phone: newUser.phone,
        address: newUser.address,
        tokenUser: newUser.tokenUser,
      },
    });
  } catch (error) {
    console.error('Lỗi đăng ký tài khoản:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [POST] /client/auth/login
module.exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ email và mật khẩu',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
      deleted: false,
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Email không tồn tại trong hệ thống!',
      });
    }

    if (user.password !== password) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu không chính xác!',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đang bị khóa!',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công!',
      data: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        tokenUser: user.tokenUser,
      },
    });
  } catch (error) {
    console.error('Lỗi đăng nhập:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [GET] /client/auth/user-info (Lấy thông tin khi quay lại trang bằng tokenUser)
module.exports.getUserInfo = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '') || req.query.tokenUser;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng cung cấp token đăng nhập!',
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
        message: 'Token không hợp lệ hoặc tài khoản đã bị khóa!',
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Lỗi lấy thông tin người dùng:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [PUT] /client/auth/update-profile
module.exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const { fullName, phone, address } = req.body;

    if (!fullName || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Họ và tên không được để trống!',
      });
    }

    if (!phone || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Số điện thoại không được để trống!',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address ? address.trim() : '',
      },
      { new: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin tài khoản thành công!',
      data: updatedUser,
    });
  } catch (error) {
    console.error('Lỗi cập nhật tài khoản:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [PUT] /client/auth/change-password
module.exports.changePassword = async (req, res) => {
  try {
    const userId = req.user._id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập mật khẩu hiện tại!',
      });
    }

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới phải có ít nhất 6 ký tự!',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Xác nhận mật khẩu mới không khớp!',
      });
    }

    // Lấy user kèm mật khẩu hiện tại trong DB
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy thông tin tài khoản!',
      });
    }

    if (user.password !== currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu hiện tại không chính xác!',
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công! Vui lòng ghi nhớ mật khẩu mới.',
    });
  } catch (error) {
    console.error('Lỗi đổi mật khẩu:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [GET] /client/auth/password/forgot
module.exports.forgotPassword = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Vui lòng nhập email để nhận mã OTP khôi phục mật khẩu.',
  });
};

// [POST] /client/auth/password/forgot
module.exports.forgotPasswordPost = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({
      email,
      deleted: false,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Email không tồn tại trong hệ thống!',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đang bị khóa!',
      });
    }

    const otp = generateHelper.generateRandomNumber(6);
    const expireAt = new Date(Date.now() + 5 * 60 * 1000); // 5 phút

    await ForgotPassword.deleteMany({ email: user.email });
    await ForgotPassword.create({
      email: user.email,
      otp,
      expireAt,
    });

    const subject = '[HK OUTFIT] Mã OTP xác thực khôi phục mật khẩu';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #1e3a8a; margin-top: 0;">Khôi phục mật khẩu HK OUTFIT</h2>
        <p>Xin chào <strong>${user.fullName}</strong>,</p>
        <p>Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản <strong>${user.email}</strong>.</p>
        <p>Mã OTP xác thực của bạn là:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #d81b60; background: #fdf2f8; padding: 14px 20px; text-align: center; border-radius: 8px; margin: 16px 0;">
          ${otp}
        </div>
        <p style="color: #475569; font-size: 14px;">Mã OTP này có hiệu lực trong vòng <strong>5 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
        <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
      </div>
    `;

    await sendMailHelper.sendMail(user.email, subject, html);

    res.status(200).json({
      success: true,
      message: 'Mã OTP đã được gửi đến email của bạn. Mã có hiệu lực trong 5 phút!',
      data: {
        email: user.email,
        expiresInSeconds: 300,
      },
    });
  } catch (error) {
    console.error('Lỗi gửi OTP quên mật khẩu:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể gửi email OTP: ' + error.message,
    });
  }
};

// [GET] /client/auth/password/otp
module.exports.otpPassword = async (req, res) => {
  try {
    const email = req.query?.email ? String(req.query.email).trim().toLowerCase() : '';
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin email!',
      });
    }

    const record = await ForgotPassword.findOne({
      email,
      expireAt: { $gt: new Date() },
    });

    res.status(200).json({
      success: true,
      data: {
        email,
        hasActiveOtp: Boolean(record),
        expireAt: record ? record.expireAt : null,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [POST] /client/auth/password/otp
module.exports.otpPasswordPost = async (req, res) => {
  try {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : '';
    const otp = req.body?.otp ? String(req.body.otp).trim() : '';

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ email và mã OTP!',
      });
    }

    const otpRecord = await ForgotPassword.findOne({
      email,
      otp,
      expireAt: { $gt: new Date() },
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Mã OTP không chính xác hoặc đã hết hạn!',
      });
    }

    const user = await User.findOne({
      email,
      deleted: false,
      status: 'active',
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc đã bị khóa!',
      });
    }

    await ForgotPassword.deleteMany({ email });

    res.status(200).json({
      success: true,
      message: 'Xác thực OTP thành công!',
      data: {
        tokenUser: user.tokenUser,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Lỗi xác thực OTP:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [GET] /client/auth/password/reset
module.exports.resetPassword = async (req, res) => {
  try {
    const tokenUser = extractTokenUser(req);
    if (!tokenUser) {
      return res.status(401).json({
        success: false,
        message: 'Thiếu token xác thực!',
      });
    }

    const user = await User.findOne({
      tokenUser,
      deleted: false,
      status: 'active',
    }).select('email fullName');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token không hợp lệ hoặc đã hết hạn!',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Token hợp lệ.',
      data: {
        email: user.email,
        fullName: user.fullName,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

// [POST] /client/auth/password/reset
module.exports.resetPasswordPost = async (req, res) => {
  try {
    const tokenUser = req.resetTokenUser || extractTokenUser(req);
    const { password } = req.body;

    const user = await User.findOne({
      tokenUser,
      deleted: false,
      status: 'active',
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token không hợp lệ hoặc tài khoản đã bị khóa!',
      });
    }

    user.password = password;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công!',
      data: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        tokenUser: user.tokenUser,
      },
    });
  } catch (error) {
    console.error('Lỗi đặt lại mật khẩu:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra trên hệ thống: ' + error.message,
    });
  }
};

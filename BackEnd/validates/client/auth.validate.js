const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const extractTokenUser = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.split(' ')[1];
    }
    return authHeader;
  }
  return (
    req.headers['token-user'] ||
    req.body?.tokenUser ||
    req.query?.tokenUser ||
    null
  );
};

module.exports.forgotPasswordPost = (req, res, next) => {
  const email = req.body?.email;

  if (!email || !String(email).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng nhập địa chỉ email!',
    });
  }

  if (!EMAIL_REGEX.test(String(email).trim())) {
    return res.status(400).json({
      success: false,
      message: 'Email không đúng định dạng!',
    });
  }

  req.body.email = String(email).trim().toLowerCase();
  next();
};

module.exports.confirmPasswordPost = (req, res, next) => {
  const tokenUser = extractTokenUser(req);
  const { password, confirmPassword } = req.body || {};

  if (!tokenUser) {
    return res.status(401).json({
      success: false,
      message: 'Thiếu token xác thực người dùng!',
    });
  }

  if (!password || String(password).length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Mật khẩu mới phải có ít nhất 6 ký tự!',
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: 'Xác nhận mật khẩu mới không khớp!',
    });
  }

  req.resetTokenUser = tokenUser;
  next();
};

module.exports.extractTokenUser = extractTokenUser;

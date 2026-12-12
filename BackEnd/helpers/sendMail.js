const nodemailer = require('nodemailer');

module.exports.sendMail = async (email, subject, html) => {
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASS;

  if (!emailUser || !emailPass) {
    throw new Error(
      'Chưa cấu hình EMAIL_USER hoặc EMAIL_PASS trong file .env của BackEnd'
    );
  }

  const transportConfig = process.env.EMAIL_HOST
    ? {
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT) || 587,
        secure: Number(process.env.EMAIL_PORT) === 465,
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      }
    : {
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      };

  const transporter = nodemailer.createTransport(transportConfig);

  const mailOptions = {
    from: `"HK OUTFIT" <${emailUser}>`,
    to: email,
    subject,
    html,
  };

  return transporter.sendMail(mailOptions);
};

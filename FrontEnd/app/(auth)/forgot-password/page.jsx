'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '@/app/css/client/register.css';
import { apiPost } from '@/app/lib/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!trimmed) {
      setError('Vui lòng nhập địa chỉ email');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Email không đúng định dạng (ví dụ: khachhang@gmail.com)');
      return;
    }

    setError('');
    setServerError('');
    setLoading(true);

    try {
      const res = await apiPost('/client/auth/password/forgot', {
        email: trimmed.toLowerCase(),
      });

      if (res && res.success) {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('hk_reset_email', trimmed.toLowerCase());
        }
        router.push(`/otp-password?email=${encodeURIComponent(trimmed.toLowerCase())}`);
      } else {
        setServerError(res?.message || 'Không thể gửi mã OTP. Vui lòng thử lại.');
      }
    } catch (err) {
      setServerError(
        err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page-wrapper login-page-wrapper">
      <div className="register-container login-container">
        <div className="register-benefits-panel login-benefits-panel">
          <div>
            <div className="benefits-header">
              <h2>Khôi Phục Mật Khẩu</h2>
              <p>
                Đừng lo lắng! Chỉ với 3 bước đơn giản, bạn sẽ lấy lại quyền truy cập tài khoản HK OUTFIT ngay lập tức.
              </p>
            </div>

            <ul className="benefits-list">
              <li className="benefit-item">
                <div className="benefit-icon-badge">1️⃣</div>
                <div className="benefit-text">
                  <h4>Nhập Email Đăng Ký</h4>
                  <p>Hệ thống sẽ kiểm tra email tài khoản của bạn trên HK OUTFIT.</p>
                </div>
              </li>
              <li className="benefit-item">
                <div className="benefit-icon-badge">2️⃣</div>
                <div className="benefit-text">
                  <h4>Nhận Mã OTP 6 Số</h4>
                  <p>Mã xác thực được gửi tự động về hộp thư của bạn và có hiệu lực trong 5 phút.</p>
                </div>
              </li>
              <li className="benefit-item">
                <div className="benefit-icon-badge">3️⃣</div>
                <div className="benefit-text">
                  <h4>Đặt Mật Khẩu Mới &amp; Đăng Nhập</h4>
                  <p>Sau khi đổi mật khẩu thành công, bạn sẽ được tự động đăng nhập về trang chủ.</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="benefits-footer-quote">
            💬 <em>&ldquo;HK OUTFIT - Bảo mật thông tin khách hàng tuyệt đối 100%!&rdquo;</em>
          </div>
        </div>

        <div className="register-form-panel login-form-panel">
          <div className="form-header-block">
            <h1>Quên Mật Khẩu?</h1>
            <p>
              Nhập địa chỉ email đã đăng ký để nhận mã OTP xác thực.{' '}
              <Link href="/login" className="auth-switch-link">
                Quay lại đăng nhập
              </Link>
            </p>
          </div>

          {serverError && (
            <div className="register-alert register-alert-danger">
              <span>⚠️</span>
              <span>{serverError}</span>
            </div>
          )}

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field-group">
              <label htmlFor="forgot-email">
                Địa chỉ Email <span className="required">*</span>
              </label>
              <div className="form-input-wrapper">
                <span className="form-input-icon">✉️</span>
                <input
                  type="email"
                  id="forgot-email"
                  name="email"
                  className={`form-input-text ${error ? 'has-error' : ''}`}
                  placeholder="tenban@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                    if (serverError) setServerError('');
                  }}
                  autoComplete="email"
                />
              </div>
              {error && <div className="field-error-msg">{error}</div>}
            </div>

            <button
              type="submit"
              className="btn-submit-register"
              disabled={loading}
            >
              {loading ? 'Đang gửi mã OTP...' : '📩 Gửi Mã OTP Xác Thực'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

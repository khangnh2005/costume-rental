'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '@/app/css/client/register.css';
import { apiGet, apiPost } from '@/app/lib/api';
import { useAuth } from '@/app/context/AuthContext';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { setAuthSession } = useAuth();

  const [resetToken, setResetToken] = useState('');
  const [email, setEmail] = useState('');
  const [tokenValid, setTokenValid] = useState(true);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const verifyToken = async () => {
      if (typeof window === 'undefined') return;

      const token = sessionStorage.getItem('hk_reset_token') || '';
      const savedEmail = sessionStorage.getItem('hk_reset_email') || '';
      setEmail(savedEmail);

      if (!token) {
        setTokenValid(false);
        return;
      }

      setResetToken(token);
      try {
        const res = await apiGet('/client/auth/password/reset', {
          Authorization: `Bearer ${token}`,
        });
        if (res && res.success) {
          if (res.data?.email) setEmail(res.data.email);
          setTokenValid(true);
        } else {
          setTokenValid(false);
        }
      } catch {
        setTokenValid(false);
      }
    };

    verifyToken();
  }, []);

  const validate = () => {
    const err = {};
    if (!password) {
      err.password = 'Vui lòng nhập mật khẩu mới';
    } else if (password.length < 6) {
      err.password = 'Mật khẩu mới phải có ít nhất 6 ký tự';
    }

    if (!confirmPassword) {
      err.confirmPassword = 'Vui lòng xác nhận mật khẩu mới';
    } else if (password !== confirmPassword) {
      err.confirmPassword = 'Xác nhận mật khẩu mới không khớp';
    }

    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setServerError('');

    try {
      const res = await apiPost(
        '/client/auth/password/reset',
        {
          password,
          confirmPassword,
          tokenUser: resetToken,
        },
        {
          Authorization: `Bearer ${resetToken}`,
        }
      );

      if (res && res.success && res.data) {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('hk_reset_token');
          sessionStorage.removeItem('hk_reset_email');
        }

        setAuthSession(res.data);
        setIsSuccess(true);

        setTimeout(() => {
          router.push('/');
        }, 1200);
      } else {
        setServerError(res?.message || 'Không thể đổi mật khẩu. Vui lòng thử lại.');
      }
    } catch (err) {
      setServerError(
        err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ'
      );
    } finally {
      setLoading(false);
    }
  };

  if (!tokenValid) {
    return (
      <div className="register-page-wrapper login-page-wrapper">
        <div className="register-success-box">
          <div className="success-check-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            !
          </div>
          <h2 className="success-title">Phiên Đặt Lại Mật Khẩu Không Hợp Lệ</h2>
          <p className="success-desc">
            Bạn cần xác thực email và mã OTP trước khi đặt lại mật khẩu mới.
          </p>
          <div className="success-actions-row">
            <Link href="/forgot-password" className="btn-success-primary">
              Quay Lại Quên Mật Khẩu
            </Link>
            <Link href="/login" className="btn-success-secondary">
              Về Trang Đăng Nhập
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="register-page-wrapper login-page-wrapper">
        <div className="register-success-box">
          <div className="success-check-icon">✓</div>
          <h2 className="success-title">Đổi Mật Khẩu Thành Công!</h2>
          <p className="success-desc">
            Mật khẩu mới của bạn đã được cập nhật. Hệ thống đang tự động đăng nhập và chuyển về trang chủ...
          </p>
          <div className="success-actions-row">
            <Link href="/" className="btn-success-primary">
              Về Trang Chủ Ngay 🏠
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="register-page-wrapper login-page-wrapper">
      <div className="register-container login-container">
        <div className="register-benefits-panel login-benefits-panel">
          <div>
            <div className="benefits-header">
              <h2>Đặt Mật Khẩu Mới</h2>
              <p>
                Tài khoản <strong>{email || 'của bạn'}</strong> đã được xác thực thành công. Hãy tạo mật khẩu mới an toàn!
              </p>
            </div>

            <ul className="benefits-list">
              <li className="benefit-item">
                <div className="benefit-icon-badge">🔑</div>
                <div className="benefit-text">
                  <h4>Tối Thiểu 6 Ký Tự</h4>
                  <p>Nên kết hợp chữ cái, số hoặc ký tự đặc biệt để tăng độ bảo mật.</p>
                </div>
              </li>
              <li className="benefit-item">
                <div className="benefit-icon-badge">⚡</div>
                <div className="benefit-text">
                  <h4>Tự Động Đăng Nhập</h4>
                  <p>Ngay sau khi lưu mật khẩu mới, bạn sẽ được đưa thẳng vào trang chủ.</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="benefits-footer-quote">
            💬 <em>&ldquo;HK OUTFIT - Sẵn sàng cùng bạn tỏa sáng trên mọi sân khấu!&rdquo;</em>
          </div>
        </div>

        <div className="register-form-panel login-form-panel">
          <div className="form-header-block">
            <h1>Tạo Mật Khẩu Mới</h1>
            <p>
              Nhập mật khẩu mới cho tài khoản{' '}
              <strong>{email || 'của bạn'}</strong>.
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
              <label htmlFor="reset-password">
                Mật khẩu mới <span className="required">*</span>
              </label>
              <div className="form-input-wrapper">
                <span className="form-input-icon">🔒</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="reset-password"
                  name="password"
                  className={`form-input-text ${errors.password ? 'has-error' : ''}`}
                  placeholder="Nhập mật khẩu mới (ít nhất 6 ký tự)"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((p) => ({ ...p, password: '' }));
                    if (serverError) setServerError('');
                  }}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="btn-toggle-pwd"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showPassword ? '👁️' : '🙈'}
                </button>
              </div>
              {errors.password && <div className="field-error-msg">{errors.password}</div>}
            </div>

            <div className="form-field-group">
              <label htmlFor="reset-confirm-password">
                Xác nhận mật khẩu mới <span className="required">*</span>
              </label>
              <div className="form-input-wrapper">
                <span className="form-input-icon">🔒</span>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  id="reset-confirm-password"
                  name="confirmPassword"
                  className={`form-input-text ${errors.confirmPassword ? 'has-error' : ''}`}
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors((p) => ({ ...p, confirmPassword: '' }));
                    }
                    if (serverError) setServerError('');
                  }}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="btn-toggle-pwd"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex={-1}
                  aria-label="Hiện/ẩn xác nhận mật khẩu"
                >
                  {showConfirmPassword ? '👁️' : '🙈'}
                </button>
              </div>
              {errors.confirmPassword && (
                <div className="field-error-msg">{errors.confirmPassword}</div>
              )}
            </div>

            <button
              type="submit"
              className="btn-submit-register"
              disabled={loading}
            >
              {loading ? 'Đang cập nhật mật khẩu...' : '🔐 Đổi Mật Khẩu & Đăng Nhập'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

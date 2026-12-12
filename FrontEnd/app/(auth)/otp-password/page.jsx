'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import '@/app/css/client/register.css';
import { apiPost } from '@/app/lib/api';

function OtpPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const queryEmail = searchParams.get('email');
    if (queryEmail) {
      setEmail(queryEmail);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('hk_reset_email', queryEmail);
      }
    } else if (typeof window !== 'undefined') {
      const savedEmail = sessionStorage.getItem('hk_reset_email') || '';
      setEmail(savedEmail);
    }
  }, [searchParams]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const trimmedOtp = otp.trim();

    if (!email) {
      setServerError('Không tìm thấy email xác thực. Vui lòng quay lại bước nhập email.');
      return;
    }
    if (!trimmedOtp || trimmedOtp.length < 6) {
      setError('Vui lòng nhập đủ 6 chữ số mã OTP');
      return;
    }

    setError('');
    setServerError('');
    setInfoMessage('');
    setLoading(true);

    try {
      const res = await apiPost('/client/auth/password/otp', {
        email,
        otp: trimmedOtp,
      });

      if (res && res.success && res.data?.tokenUser) {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('hk_reset_token', res.data.tokenUser);
          sessionStorage.setItem('hk_reset_email', res.data.email || email);
        }
        router.push('/reset-password');
      } else {
        setServerError(res?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
      }
    } catch (err) {
      setServerError(
        err.response?.data?.message || err.message || 'Lỗi xác thực mã OTP'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email || resending) return;
    setResending(true);
    setServerError('');
    setInfoMessage('');

    try {
      const res = await apiPost('/client/auth/password/forgot', { email });
      if (res && res.success) {
        setSecondsLeft(300);
        setOtp('');
        setInfoMessage('Mã OTP mới đã được gửi đến email của bạn!');
      } else {
        setServerError(res?.message || 'Không thể gửi lại mã OTP.');
      }
    } catch (err) {
      setServerError(
        err.response?.data?.message || err.message || 'Lỗi gửi lại mã OTP'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="register-page-wrapper login-page-wrapper">
      <div className="register-container login-container">
        <div className="register-benefits-panel login-benefits-panel">
          <div>
            <div className="benefits-header">
              <h2>Xác Thực Mã OTP</h2>
              <p>
                Chúng tôi đã gửi một mã OTP gồm 6 chữ số đến hộp thư của bạn. Vui lòng kiểm tra cả mục Spam/Quảng cáo nếu chưa thấy.
              </p>
            </div>

            <ul className="benefits-list">
              <li className="benefit-item">
                <div className="benefit-icon-badge">⏱️</div>
                <div className="benefit-text">
                  <h4>Thời Hạn 5 Phút</h4>
                  <p>
                    Mã OTP sẽ tự động hết hiệu lực sau{' '}
                    <strong>{formatTime(secondsLeft)}</strong>.
                  </p>
                </div>
              </li>
              <li className="benefit-item">
                <div className="benefit-icon-badge">🔐</div>
                <div className="benefit-text">
                  <h4>Xác Thực Một Lần</h4>
                  <p>Mỗi mã OTP chỉ sử dụng được một lần duy nhất để đảm bảo an toàn.</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="benefits-footer-quote">
            💬 <em>&ldquo;HK OUTFIT - Luôn đồng hành bảo vệ tài khoản của bạn!&rdquo;</em>
          </div>
        </div>

        <div className="register-form-panel login-form-panel">
          <div className="form-header-block">
            <h1>Nhập Mã OTP</h1>
            <p>
              Mã xác thực đã được gửi tới{' '}
              <strong>{email || 'email của bạn'}</strong>.{' '}
              <Link href="/forgot-password" className="auth-switch-link">
                Đổi email khác
              </Link>
            </p>
          </div>

          {infoMessage && (
            <div
              className="register-alert"
              style={{
                background: '#ecfdf5',
                color: '#065f46',
                border: '1px solid #a7f3d0',
              }}
            >
              <span>✅</span>
              <span>{infoMessage}</span>
            </div>
          )}

          {serverError && (
            <div className="register-alert register-alert-danger">
              <span>⚠️</span>
              <span>{serverError}</span>
            </div>
          )}

          <form className="register-form" onSubmit={handleVerifyOtp} noValidate>
            <div className="form-field-group">
              <div className="form-label-with-link">
                <label htmlFor="otp-code">
                  Mã OTP (6 chữ số) <span className="required">*</span>
                </label>
                <span style={{ fontSize: '13px', color: secondsLeft > 0 ? '#2563eb' : '#dc2626', fontWeight: 600 }}>
                  {secondsLeft > 0
                    ? `Còn lại: ${formatTime(secondsLeft)}`
                    : 'Mã OTP đã hết hạn'}
                </span>
              </div>
              <div className="form-input-wrapper">
                <span className="form-input-icon">🔢</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  id="otp-code"
                  name="otp"
                  className={`form-input-text ${error ? 'has-error' : ''}`}
                  placeholder="Nhập 6 chữ số OTP"
                  value={otp}
                  onChange={(e) => {
                    const numeric = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(numeric);
                    if (error) setError('');
                    if (serverError) setServerError('');
                  }}
                  style={{ letterSpacing: '4px', fontWeight: 700 }}
                />
              </div>
              {error && <div className="field-error-msg">{error}</div>}
            </div>

            <button
              type="submit"
              className="btn-submit-register"
              disabled={loading || secondsLeft === 0}
            >
              {loading ? 'Đang kiểm tra mã OTP...' : '✅ Xác Nhận Mã OTP'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '14px' }}>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="auth-switch-link"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: resending ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                }}
              >
                {resending ? 'Đang gửi lại...' : '🔄 Gửi lại mã OTP mới'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function OtpPasswordPage() {
  return (
    <Suspense fallback={<div className="register-page-wrapper">Đang tải...</div>}>
      <OtpPasswordContent />
    </Suspense>
  );
}

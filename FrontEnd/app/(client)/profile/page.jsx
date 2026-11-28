'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { useAuth, apiGet, apiPut } from '@/app/context/AuthContext';
import { getMyReviews } from '@/app/lib/api';
import { getOptimizedImageUrl } from '@/app/lib/imageOptimizer';
import SlipModal from '@/app/(client)/components/SlipModal';
import BankTransferQrBox from '@/app/(client)/components/BankTransferQrBox';
import '@/app/css/client/profile.css';

const STATUS_LABELS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận (Đã cọc)',
  SHIPPING: 'Đang giao đồ',
  RENTING: 'Đang thuê đồ',
  CHECKING: 'Đang kiểm tra trả đồ',
  COMPLETED: 'Hoàn tất đơn',
  CANCELLED: 'Đã hủy',
};

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'info';

  const { user, token, isLoggedIn, loading: authLoading, updateProfile, changePassword, logout } = useAuth();

  const [activeTab, setActiveTab] = useState(initialTab === 'orders' ? 'orders' : initialTab === 'password' ? 'password' : 'info');

  // Form Thông tin cá nhân
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phone: '',
    address: '',
  });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  // Form Đổi mật khẩu
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [pwdSaving, setPwdSaving] = useState(false);

  // Danh sách đơn thuê
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeSlip, setActiveSlip] = useState(null);
  const [myReviews, setMyReviews] = useState([]);
  const [cancelLoadingId, setCancelLoadingId] = useState(null);

  // Cập nhật profileForm khi user được nạp
  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || '',
        phone: user.phone || '',
        address: user.address || '',
      });
    }
  }, [user]);

  // Đồng bộ tab từ URL params nếu thay đổi
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'orders') setActiveTab('orders');
    else if (tabParam === 'password') setActiveTab('password');
    else if (tabParam === 'info') setActiveTab('info');
  }, [searchParams]);

  // Nạp danh sách đơn thuê khi chuyển sang tab orders
  useEffect(() => {
    if (activeTab === 'orders' && token) {
      fetchMyOrders(statusFilter);
      fetchMyReviews();
    }
  }, [activeTab, token, statusFilter]);

  const fetchMyReviews = async () => {
    if (!token) return;
    try {
      const res = await getMyReviews(token);
      if (res && res.success && Array.isArray(res.data)) {
        setMyReviews(res.data);
      }
    } catch (err) {
      console.error('Lỗi khi nạp đánh giá của tôi:', err);
    }
  };

  const fetchMyOrders = async (status) => {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const url = status && status !== 'ALL'
        ? `/client/orders/my-orders?status=${status}`
        : '/client/orders/my-orders';
      const res = await apiGet(url, { Authorization: `Bearer ${token}` });
      if (res && res.success && res.data) {
        setOrders(res.data);
      }
    } catch (err) {
      console.error('Lỗi khi nạp danh sách đơn thuê:', err);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });

    if (!profileForm.fullName.trim()) {
      setProfileMsg({ type: 'error', text: 'Họ và tên không được để trống!' });
      return;
    }
    if (!profileForm.phone.trim()) {
      setProfileMsg({ type: 'error', text: 'Số điện thoại không được để trống!' });
      return;
    }

    setProfileSaving(true);
    const res = await updateProfile(profileForm);
    setProfileSaving(false);

    if (res.success) {
      setProfileMsg({ type: 'success', text: res.message || 'Cập nhật thông tin thành công!' });
    } else {
      setProfileMsg({ type: 'error', text: res.message || 'Có lỗi xảy ra khi cập nhật.' });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });

    if (!pwdForm.currentPassword) {
      setPwdMsg({ type: 'error', text: 'Vui lòng nhập mật khẩu hiện tại!' });
      return;
    }
    if (!pwdForm.newPassword || pwdForm.newPassword.length < 6) {
      setPwdMsg({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 6 ký tự!' });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdMsg({ type: 'error', text: 'Xác nhận mật khẩu mới không khớp!' });
      return;
    }

    setPwdSaving(true);
    const res = await changePassword(pwdForm);
    setPwdSaving(false);

    if (res.success) {
      setPwdMsg({ type: 'success', text: res.message || 'Đổi mật khẩu thành công!' });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } else {
      setPwdMsg({ type: 'error', text: res.message || 'Có lỗi xảy ra khi đổi mật khẩu.' });
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy đơn thuê trang phục này không?')) {
      return;
    }

    setCancelLoadingId(orderId);
    try {
      const res = await apiPut(
        `/client/orders/cancel/${orderId}`,
        {},
        { Authorization: `Bearer ${token}` }
      );

      if (res && res.success) {
        alert('Đã hủy đơn thuê thành công!');
        fetchMyOrders(statusFilter);
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder(res.data);
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Lỗi khi hủy đơn hàng';
      alert('Không thể hủy đơn: ' + msg);
    } finally {
      setCancelLoadingId(null);
    }
  };

  const formatPrice = (val) => {
    return new Intl.NumberFormat('vi-VN').format(val || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '---';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '---';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  if (authLoading) {
    return (
      <div className="profile-page-wrapper" style={{ textAlign: 'center', padding: '100px 0' }}>
        <p style={{ color: '#64748b' }}>Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="profile-page-wrapper" style={{ textAlign: 'center', padding: '80px 20px' }}>
        <div style={{ fontSize: '50px', marginBottom: '16px' }}>🔒</div>
        <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a', marginBottom: '10px' }}>
          Bạn Chưa Đăng Nhập
        </h2>
        <p style={{ color: '#64748b', marginBottom: '24px' }}>
          Vui lòng đăng nhập để xem và quản lý thông tin tài khoản cũng như lịch sử đơn thuê trang phục của bạn.
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <Link href="/login" className="profile-btn-primary">
            🔑 Đăng Nhập Ngay
          </Link>
          <Link
            href="/register"
            style={{
              padding: '12px 24px',
              borderRadius: '10px',
              border: '1.5px solid #cbd5e1',
              color: '#334155',
              textDecoration: 'none',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            ✨ Tạo Tài Khoản Mới
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page-wrapper">
      {/* Banner Người dùng */}
      <div className="profile-header-banner">
        <div className="profile-header-left">
          <div className="profile-avatar-circle">👤</div>
          <div className="profile-header-info">
            <h1>{user?.fullName || 'Khách Hàng'}</h1>
            <div className="profile-header-meta">
              <span>📧 {user?.email}</span>
              {user?.phone && <span>📞 {user?.phone}</span>}
              <span className="profile-badge-tier">
                👑 Hội Viên {user?.role === 'admin' ? 'Quản Trị Viên' : 'HK Outfit'}
              </span>
            </div>
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={logout}
            style={{
              background: 'rgba(255, 255, 255, 0.15)',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              color: '#ffffff',
              padding: '8px 18px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              backdropFilter: 'blur(4px)',
            }}
          >
            🚪 Đăng xuất
          </button>
        </div>
      </div>

      {/* Bố cục Grid: Sidebar Menu + Nội dung */}
      <div className="profile-layout-grid">
        {/* Sidebar Tabs */}
        <aside className="profile-sidebar">
          <button
            type="button"
            className={`profile-nav-btn ${activeTab === 'info' ? 'active' : ''}`}
            onClick={() => setActiveTab('info')}
          >
            <span className="profile-nav-icon">👤</span>
            <span>Thông tin cá nhân</span>
          </button>

          <button
            type="button"
            className={`profile-nav-btn ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            <span className="profile-nav-icon">📦</span>
            <span>Đơn thuê của tôi</span>
          </button>

          <button
            type="button"
            className={`profile-nav-btn ${activeTab === 'password' ? 'active' : ''}`}
            onClick={() => setActiveTab('password')}
          >
            <span className="profile-nav-icon">🔒</span>
            <span>Đổi mật khẩu</span>
          </button>

          <div style={{ height: '1px', background: '#e2e8f0', margin: '8px 0' }}></div>

          <Link
            href="/costumes"
            className="profile-nav-btn"
            style={{ textDecoration: 'none' }}
          >
            <span className="profile-nav-icon">👗</span>
            <span>Bộ sưu tập trang phục</span>
          </Link>
        </aside>

        {/* Nội dung Tab */}
        <main className="profile-content-card">
          {/* TAB 1: THÔNG TIN TÀI KHOẢN */}
          {activeTab === 'info' && (
            <div>
              <div className="profile-card-header">
                <div>
                  <h2 className="profile-card-title">Hồ Sơ Cá Nhân</h2>
                  <p className="profile-card-sub">
                    Xem và cập nhật thông tin liên hệ nhận trang phục thuê của bạn.
                  </p>
                </div>
              </div>

              {profileMsg.text && (
                <div
                  className={`profile-alert-box ${
                    profileMsg.type === 'success' ? 'profile-alert-success' : 'profile-alert-error'
                  }`}
                >
                  <span>{profileMsg.type === 'success' ? '✓' : '⚠️'}</span>
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleUpdateProfile}>
                <div className="profile-form-grid">
                  <div className="profile-form-group">
                    <label className="profile-form-label">
                      Họ và Tên <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="profile-form-input"
                      placeholder="Nhập họ và tên..."
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="profile-form-group">
                    <label className="profile-form-label">
                      Số Điện Thoại <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="tel"
                      className="profile-form-input"
                      placeholder="Số điện thoại nhận đồ..."
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      required
                    />
                  </div>

                  <div className="profile-form-group full-width">
                    <label className="profile-form-label">Địa Chỉ Email (Tên đăng nhập)</label>
                    <input
                      type="email"
                      className="profile-form-input"
                      value={user?.email || ''}
                      disabled
                      title="Email là định danh tài khoản và không thể thay đổi"
                    />
                    <small style={{ color: '#64748b', fontSize: '12px' }}>
                      Email liên kết với tài khoản dùng để đăng nhập và nhận hóa đơn điện tử.
                    </small>
                  </div>

                  <div className="profile-form-group full-width">
                    <label className="profile-form-label">Địa Chỉ Nhận Đồ Mặc Định</label>
                    <textarea
                      className="profile-form-input profile-form-textarea"
                      placeholder="Ví dụ: Số 123 Đường Nguyễn Trãi, Phường 2, Quận 5, TP.HCM"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    />
                    <small style={{ color: '#64748b', fontSize: '12px' }}>
                      Địa chỉ này sẽ tự động được điền khi bạn đặt thuê trang phục giao tận nơi.
                    </small>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="profile-btn-primary"
                    disabled={profileSaving}
                  >
                    {profileSaving ? '⏳ Đang lưu...' : '💾 Lưu Thay Đổi'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: ĐỔI MẬT KHẨU */}
          {activeTab === 'password' && (
            <div>
              <div className="profile-card-header">
                <div>
                  <h2 className="profile-card-title">Đổi Mật Khẩu</h2>
                  <p className="profile-card-sub">
                    Nâng cao tính bảo mật cho tài khoản của bạn với mật khẩu mới.
                  </p>
                </div>
              </div>

              {pwdMsg.text && (
                <div
                  className={`profile-alert-box ${
                    pwdMsg.type === 'success' ? 'profile-alert-success' : 'profile-alert-error'
                  }`}
                >
                  <span>{pwdMsg.type === 'success' ? '✓' : '⚠️'}</span>
                  <span>{pwdMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} style={{ maxWidth: '500px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', marginBottom: '24px' }}>
                  <div className="profile-form-group">
                    <label className="profile-form-label">
                      Mật khẩu hiện tại <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="password"
                      className="profile-form-input"
                      placeholder="Nhập mật khẩu đang sử dụng..."
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                      required
                    />
                  </div>

                  <div className="profile-form-group">
                    <label className="profile-form-label">
                      Mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="password"
                      className="profile-form-input"
                      placeholder="Tối thiểu 6 ký tự..."
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                      required
                    />
                  </div>

                  <div className="profile-form-group">
                    <label className="profile-form-label">
                      Xác nhận mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input
                      type="password"
                      className="profile-form-input"
                      placeholder="Nhập lại mật khẩu mới..."
                      value={pwdForm.confirmPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="profile-btn-primary"
                  disabled={pwdSaving}
                >
                  {pwdSaving ? '⏳ Đang xử lý...' : '🔐 Cập Nhật Mật Khẩu'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: ĐƠN THUÊ CỦA TÔI */}
          {activeTab === 'orders' && (
            <div>
              <div className="profile-card-header">
                <div>
                  <h2 className="profile-card-title">Đơn Thuê Của Tôi</h2>
                  <p className="profile-card-sub">
                    Theo dõi tình trạng đơn đặt thuê, thời hạn trả đồ và tiền cọc trang phục.
                  </p>
                </div>
                <Link
                  href="/costumes"
                  className="profile-btn-primary"
                  style={{ fontSize: '13px', padding: '8px 16px', textDecoration: 'none' }}
                >
                  + Đặt Thuê Thêm
                </Link>
              </div>

              {/* Bộ lọc trạng thái */}
              <div className="orders-filter-bar">
                {[
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'PENDING', label: 'Chờ xác nhận' },
                  { key: 'CONFIRMED', label: 'Đã xác nhận' },
                  { key: 'RENTING', label: 'Đang thuê' },
                  { key: 'COMPLETED', label: 'Hoàn tất' },
                  { key: 'CANCELLED', label: 'Đã hủy' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`order-filter-chip ${statusFilter === item.key ? 'active' : ''}`}
                    onClick={() => setStatusFilter(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Danh sách đơn */}
              {ordersLoading ? (
                <div style={{ textAlign: 'center', padding: '50px 0', color: '#64748b' }}>
                  ⏳ Đang nạp danh sách đơn thuê...
                </div>
              ) : orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
                  <div style={{ fontSize: '42px', marginBottom: '12px' }}>🛍️</div>
                  <h3 style={{ fontSize: '18px', color: '#1e293b', marginBottom: '8px' }}>
                    Chưa Có Đơn Thuê Nào
                  </h3>
                  <p style={{ fontSize: '14px', marginBottom: '20px' }}>
                    Bạn chưa có đơn thuê nào theo tiêu chí đã chọn. Hãy khám phá ngay bộ sưu tập trang phục đẹp của HK OUTFIT!
                  </p>
                  <Link href="/costumes" className="profile-btn-primary" style={{ textDecoration: 'none' }}>
                    Khám Phá Bộ Sưu Tập Trang Phục
                  </Link>
                </div>
              ) : (
                <div>
                  {orders.map((order) => {
                    const statusClass = `status-${order.orderStatus || 'PENDING'}`;
                    const statusText = STATUS_LABELS[order.orderStatus] || order.orderStatus;
                    const canCancel = order.orderStatus === 'PENDING';

                    return (
                      <div key={order._id} className="order-card">
                        <div className="order-card-header">
                          <div>
                            <div className="order-code-text">
                              <span>Mã đơn:</span>
                              <span style={{ color: '#2563eb' }}>{order.orderCode}</span>
                            </div>
                            <span className="order-date-text">
                              Ngày đặt: {formatDate(order.createdAt)} | Thời gian thuê:{' '}
                              <strong>
                                {formatDate(order.rentalPeriod?.startDate)} →{' '}
                                {formatDate(order.rentalPeriod?.endDate)} ({order.rentalPeriod?.rentalDays || 1} ngày)
                              </strong>
                            </span>
                          </div>
                          <div>
                            <span className={`order-status-badge ${statusClass}`}>
                              ● {statusText}
                            </span>
                          </div>
                        </div>

                        {/* Danh sách trang phục trong đơn */}
                        <div className="order-items-list">
                          {order.items?.map((item, idx) => (
                            <div key={idx} className="order-item-row">
                              {item.image ? (
                                <img
                                  src={getOptimizedImageUrl(item.image, { width: 100 })}
                                  alt={item.title}
                                  className="order-item-thumb"
                                  loading="lazy"
                                  decoding="async"
                                />
                              ) : (
                                <div
                                  className="order-item-thumb"
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '20px',
                                  }}
                                >
                                  👗
                                </div>
                              )}
                              <div className="order-item-info">
                                <div className="order-item-title">{item.title}</div>
                                <div className="order-item-meta">
                                  <span>
                                    Size: <strong>{item.size}</strong>
                                  </span>
                                  <span>
                                    Số lượng: <strong>{item.quantity} bộ</strong>
                                  </span>
                                  <span>
                                    Giá thuê: {formatPrice(item.dailyPrice)} đ/ngày
                                  </span>
                                  <span>
                                    Tiền cọc: {formatPrice(item.depositPrice)} đ
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Footer card */}
                        <div className="order-card-footer">
                          <div className="order-total-group">
                            <span className="order-total-label">
                              Tiền thuê ({formatPrice(order.pricing?.totalRental)} đ) + Cọc ({formatPrice(order.pricing?.totalDeposit)} đ):
                            </span>
                            <span className="order-total-val">
                              Tổng thanh toán: {formatPrice(order.pricing?.totalPayment)} đ
                            </span>
                          </div>

                          <div className="order-actions-group">
                            {order.rentalSlip && (
                              <button
                                type="button"
                                className="order-btn-view"
                                style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}
                                onClick={() => setActiveSlip(order.rentalSlip)}
                              >
                                📄 Phiếu Thuê
                              </button>
                            )}
                            {order.returnSlip && (
                              <>
                                <button
                                  type="button"
                                  className="order-btn-view"
                                  style={{ background: '#ecfdf5', color: '#15803d', borderColor: '#a7f3d0' }}
                                  onClick={() => setActiveSlip(order.returnSlip)}
                                >
                                  ✅ Phiếu Trả
                                </button>
                                <button
                                  type="button"
                                  className="order-btn-view"
                                  style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }}
                                  onClick={() => setActiveSlip(order.returnSlip)}
                                >
                                  {(order.items || []).length > 0 &&
                                  (order.items || []).every((it) =>
                                    myReviews.some(
                                      (r) =>
                                        String(r.orderId) === String(order._id) &&
                                        String(r.costumeId) === String(it.costumeId)
                                    )
                                  )
                                    ? '✓ Đã Đánh Giá'
                                    : '⭐ Đánh Giá'}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="order-btn-view"
                              onClick={() => setSelectedOrder(order)}
                            >
                              🔍 Chi Tiết Đơn
                            </button>

                            {canCancel && (
                              <button
                                type="button"
                                className="order-btn-cancel"
                                disabled={cancelLoadingId === order._id}
                                onClick={() => handleCancelOrder(order._id)}
                              >
                                {cancelLoadingId === order._id ? '⏳ Đang hủy...' : '✕ Hủy Đơn'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* MODAL CHI TIẾT ĐƠN HÀNG */}
      {selectedOrder && (
        <div className="order-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="order-modal-container" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="order-modal-close"
              onClick={() => setSelectedOrder(null)}
              aria-label="Đóng"
            >
              ✕
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <span className={`order-status-badge status-${selectedOrder.orderStatus}`}>
                ● {STATUS_LABELS[selectedOrder.orderStatus] || selectedOrder.orderStatus}
              </span>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                Ngày tạo: {formatDate(selectedOrder.createdAt)}
              </span>
            </div>

            <h2 style={{ fontSize: '22px', fontWeight: '800', color: '#0f172a', margin: '0 0 16px 0' }}>
              Chi Tiết Đơn Thuê: {selectedOrder.orderCode}
            </h2>

            {/* Thông tin người thuê & giao nhận */}
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '20px',
              }}
            >
              <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: '0 0 10px 0' }}>
                📍 Thông Tin Người Nhận & Thời Gian Thuê
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '13.5px' }}>
                <div>
                  <span style={{ color: '#64748b' }}>Người nhận:</span>{' '}
                  <strong>{selectedOrder.customerSnapshot?.fullName}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Số điện thoại:</span>{' '}
                  <strong>{selectedOrder.customerSnapshot?.phone}</strong>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span style={{ color: '#64748b' }}>Địa chỉ giao đồ:</span>{' '}
                  <span>{selectedOrder.customerSnapshot?.shippingAddress || 'Nhận tại cửa hàng HK Outfit'}</span>
                </div>
                <div style={{ gridColumn: '1 / -1', borderTop: '1px solid #e2e8f0', paddingTop: '8px', marginTop: '4px' }}>
                  <span style={{ color: '#64748b' }}>Thời gian thuê:</span>{' '}
                  <strong style={{ color: '#2563eb' }}>
                    Từ {formatDate(selectedOrder.rentalPeriod?.startDate)} đến {formatDate(selectedOrder.rentalPeriod?.endDate)} ({selectedOrder.rentalPeriod?.rentalDays || 1} ngày)
                  </strong>
                </div>
              </div>
            </div>

            {/* Danh sách trang phục */}
            <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: '0 0 10px 0' }}>
              👗 Trang Phục Thuê ({selectedOrder.items?.length || 0})
            </h4>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', marginBottom: '20px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                <thead style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0' }}>
                  <tr>
                    <th style={{ padding: '10px 14px', textAlign: 'left' }}>Sản phẩm</th>
                    <th style={{ padding: '10px', textAlign: 'center' }}>Size</th>
                    <th style={{ padding: '10px', textAlign: 'center' }}>SL</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Tiền thuê</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Tiền cọc</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items?.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {item.image && (
                          <img
                            src={getOptimizedImageUrl(item.image, { width: 100 })}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            style={{ width: '38px', height: '38px', borderRadius: '6px', objectFit: 'cover' }}
                          />
                        )}
                        <strong>{item.title}</strong>
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>{item.size}</td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '600' }}>
                        {formatPrice(item.subtotalRental)} đ
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', color: '#64748b' }}>
                        {formatPrice(item.subtotalDeposit)} đ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Chi tiết chi phí */}
            <div
              style={{
                backgroundColor: '#fef2f2',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '20px',
                fontSize: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: '#475569' }}>Tổng tiền thuê đồ:</span>
                <strong>{formatPrice(selectedOrder.pricing?.totalRental)} đ</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: '#475569' }}>Tổng tiền đặt cọc (hoàn lại khi trả đồ):</span>
                <strong>{formatPrice(selectedOrder.pricing?.totalDeposit)} đ</strong>
              </div>
              {selectedOrder.pricing?.penaltyFee > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: '#b91c1c' }}>
                  <span>Phụ phí / Trừ hư hại:</span>
                  <strong>+{formatPrice(selectedOrder.pricing?.penaltyFee)} đ</strong>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid #fecaca',
                  paddingTop: '8px',
                  marginTop: '6px',
                  fontSize: '17px',
                  color: '#dc2626',
                  fontWeight: '800',
                }}
              >
                <span>Tổng Tiền Thanh Toán:</span>
                <span>{formatPrice(selectedOrder.pricing?.totalPayment)} đ</span>
              </div>
            </div>

            {/* Mã QR chuyển khoản nếu đơn dùng BANKING và chưa hủy */}
            {selectedOrder.payments?.[0]?.method === 'BANKING' &&
              selectedOrder.orderStatus !== 'CANCELLED' && (
                <BankTransferQrBox
                  order={selectedOrder}
                  token={token}
                  onPaymentSuccess={() => {
                    fetchMyOrders(statusFilter);
                    setSelectedOrder((prev) =>
                      prev
                        ? {
                            ...prev,
                            orderStatus:
                              prev.orderStatus === 'PENDING'
                                ? 'CONFIRMED'
                                : prev.orderStatus,
                          }
                        : prev
                    );
                  }}
                />
              )}

            {/* Ghi chú */}
            {selectedOrder.notes && (
              <div style={{ fontSize: '13px', color: '#475569', marginBottom: '20px' }}>
                <strong>Ghi chú đơn hàng:</strong> {selectedOrder.notes}
              </div>
            )}

            {/* Nút hành động */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              {selectedOrder.rentalSlip && (
                <button
                  type="button"
                  className="order-btn-view"
                  style={{ padding: '10px 16px', background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}
                  onClick={() => setActiveSlip(selectedOrder.rentalSlip)}
                >
                  📄 Xem Phiếu Thuê ({selectedOrder.rentalSlip.slipCode})
                </button>
              )}
              {selectedOrder.returnSlip && (
                <button
                  type="button"
                  className="order-btn-view"
                  style={{ padding: '10px 16px', background: '#ecfdf5', color: '#15803d', borderColor: '#a7f3d0' }}
                  onClick={() => setActiveSlip(selectedOrder.returnSlip)}
                >
                  ✅ Xem Phiếu Trả ({selectedOrder.returnSlip.slipCode})
                </button>
              )}
              {selectedOrder.orderStatus === 'PENDING' && (
                <button
                  type="button"
                  className="order-btn-cancel"
                  style={{ padding: '10px 20px' }}
                  onClick={() => handleCancelOrder(selectedOrder._id)}
                >
                  ✕ Hủy Đơn Thuê Này
                </button>
              )}
              <button
                type="button"
                className="profile-btn-primary"
                onClick={() => setSelectedOrder(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSlip && (
        <SlipModal
          slip={activeSlip}
          onClose={() => setActiveSlip(null)}
          token={token}
          myReviews={myReviews}
          onReviewSubmitted={(newReview) => {
            if (newReview) {
              setMyReviews((prev) => [newReview, ...prev]);
            }
          }}
        />
      )}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div style={{ textAlign: 'center', padding: '100px 0' }}>Đang nạp trang...</div>}>
      <ProfileContent />
    </Suspense>
  );
}

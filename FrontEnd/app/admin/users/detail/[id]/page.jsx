'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import '@/app/css/admin/users/style.css';

const ORDER_STATUS_LABELS = {
  PENDING: { label: 'Chờ xác nhận', bg: '#fef3c7', color: '#b45309' },
  CONFIRMED: { label: 'Đã xác nhận', bg: '#dbeafe', color: '#1d4ed8' },
  SHIPPING: { label: 'Đang giao đồ', bg: '#e0e7ff', color: '#4338ca' },
  RENTING: { label: 'Đang thuê', bg: '#fae8ff', color: '#a21caf' },
  CHECKING: { label: 'Kiểm tra trả đồ', bg: '#ffedd5', color: '#c2410c' },
  COMPLETED: { label: 'Hoàn tất', bg: '#dcfce7', color: '#15803d' },
  CANCELLED: { label: 'Đã hủy', bg: '#fee2e2', color: '#b91c1c' },
};

export default function UserDetailPage() {
  const params = useParams();
  const id = params?.id;

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!id) return;

    const fetchDetail = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/admin/users/detail/${id}`);
        if (res.data.success) {
          setUser(res.data.data);
        } else {
          setErrorMessage(res.data.message || 'Không tìm thấy người dùng');
        }
      } catch (err) {
        setErrorMessage(err.response?.data?.message || 'Lỗi tải thông tin người dùng');
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [id]);

  if (loading) {
    return <div className="user-state-box">Đang tải thông tin người dùng...</div>;
  }

  if (errorMessage || !user) {
    return (
      <div className="user-state-box" style={{ color: '#b91c1c' }}>
        <p>{errorMessage || 'Không tìm thấy dữ liệu'}</p>
        <Link href="/admin/users" className="btn-form-secondary" style={{ display: 'inline-block', marginTop: '12px' }}>
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  const orders = user.orders || [];

  return (
    <div className="user-detail-wrapper">
      {/* Thông tin tài khoản */}
      <div className="user-detail-card">
        <div className="user-detail-header">
          <h2>Chi tiết Người dùng: {user.fullName}</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link href="/admin/users" className="btn-form-secondary">
              Quay lại
            </Link>
            <Link href={`/admin/users/edit/${user._id}`} className="btn-form-primary" style={{ textDecoration: 'none' }}>
              Chỉnh sửa
            </Link>
          </div>
        </div>

        <div className="user-detail-body">
          <div className="user-info-grid">
            <div className="user-info-item">
              <div className="user-info-label">Họ và tên</div>
              <div className="user-info-value">{user.fullName}</div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Email</div>
              <div className="user-info-value">{user.email}</div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Số điện thoại</div>
              <div className="user-info-value">{user.phone || '—'}</div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Địa chỉ</div>
              <div className="user-info-value">{user.address || 'Chưa cập nhật'}</div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Vai trò</div>
              <div className="user-info-value">
                <span className={`role-badge ${user.role === 'admin' ? 'admin' : 'client'}`}>
                  {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                </span>
              </div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Trạng thái</div>
              <div className="user-info-value">
                <span className={`status-badge ${user.status === 'active' ? 'active' : 'inactive'}`}>
                  {user.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}
                </span>
              </div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Ngày tạo tài khoản</div>
              <div className="user-info-value">
                {user.createdAt ? new Date(user.createdAt).toLocaleString('vi-VN') : '—'}
              </div>
            </div>

            <div className="user-info-item">
              <div className="user-info-label">Tổng số đơn thuê</div>
              <div className="user-info-value">
                <strong>{orders.length}</strong> đơn hàng
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lịch sử đơn thuê của người dùng */}
      <div className="user-detail-card">
        <div className="user-detail-header">
          <h2>Lịch sử Đơn thuê ({orders.length})</h2>
        </div>

        {orders.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Người dùng này chưa có đơn thuê nào.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="user-data-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Thời gian thuê</th>
                  <th>Số lượng đồ</th>
                  <th>Tiền thuê</th>
                  <th>Tiền cọc</th>
                  <th>Trạng thái</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const statusInfo = ORDER_STATUS_LABELS[order.orderStatus] || {
                    label: order.orderStatus,
                    bg: '#f1f5f9',
                    color: '#334155',
                  };
                  const totalQty = (order.items || []).reduce((sum, i) => sum + (i.quantity || 1), 0);

                  return (
                    <tr key={order._id}>
                      <td>
                        <strong>{order.orderCode}</strong>
                      </td>
                      <td>
                        {order.rentalPeriod?.startDate
                          ? new Date(order.rentalPeriod.startDate).toLocaleDateString('vi-VN')
                          : '—'}{' '}
                        →{' '}
                        {order.rentalPeriod?.endDate
                          ? new Date(order.rentalPeriod.endDate).toLocaleDateString('vi-VN')
                          : '—'}
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          ({order.rentalPeriod?.rentalDays || 1} ngày)
                        </div>
                      </td>
                      <td>{totalQty} bộ</td>
                      <td style={{ fontWeight: 600, color: '#16a34a' }}>
                        {(order.pricing?.totalRental || 0).toLocaleString('vi-VN')} đ
                      </td>
                      <td>{(order.pricing?.totalDeposit || 0).toLocaleString('vi-VN')} đ</td>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '12px',
                            fontWeight: 600,
                            backgroundColor: statusInfo.bg,
                            color: statusInfo.color,
                          }}
                        >
                          {statusInfo.label}
                        </span>
                      </td>
                      <td>
                        <Link href={`/admin/orders/detail/${order._id}`} className="user-btn user-btn-edit">
                          Xem đơn
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

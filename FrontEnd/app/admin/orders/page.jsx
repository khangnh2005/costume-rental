'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import '@/app/css/admin/orders/style.css';
import {
  ORDER_STATUS_CONFIG,
  ORDER_TABS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_CONFIG,
  formatCurrency,
  formatDate,
  getOrderPrimaryPayment,
} from './orderConstants';

export default function OrderListPage() {
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({
    counts: {
      ALL: 0,
      PENDING: 0,
      CONFIRMED: 0,
      SHIPPING: 0,
      RENTING: 0,
      CHECKING: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    },
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await axios.get('http://localhost:5000/admin/orders');
      if (res.data.success) {
        setOrders(res.data.data || []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      } else {
        setErrorMessage(res.data.message || 'Không thể tải danh sách đơn hàng');
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message ||
          'Không thể kết nối đến máy chủ (cổng 5000). Vui lòng kiểm tra BackEnd và thử lại.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleQuickStatusChange = async (order, nextStatus) => {
    if (!nextStatus || nextStatus === order.orderStatus) return;

    const statusLabel = ORDER_STATUS_CONFIG[nextStatus]?.label || nextStatus;
    const isTerminal = ['COMPLETED', 'CANCELLED'].includes(nextStatus);
    const confirmMsg = isTerminal
      ? `Chuyển đơn "${order.orderCode}" sang trạng thái "${statusLabel}"? Hệ thống sẽ tự động hoàn trả số lượng trang phục về kho và không thể hoàn tác trạng thái sau khi kết thúc.`
      : `Cập nhật trạng thái đơn "${order.orderCode}" thành "${statusLabel}"?`;

    if (!window.confirm(confirmMsg)) return;

    setUpdatingId(order._id);
    try {
      const res = await axios.patch(
        `http://localhost:5000/admin/orders/update-status/${order._id}`,
        { orderStatus: nextStatus }
      );
      if (res.data.success) {
        if (res.data.data) {
          setOrders((prev) =>
            prev.map((item) => (item._id === order._id ? res.data.data : item))
          );
        }
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      } else {
        alert(res.data.message || 'Cập nhật trạng thái thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật trạng thái đơn hàng');
    } finally {
      setUpdatingId('');
    }
  };

  const handleDelete = async (order) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa đơn hàng "${order.orderCode}" không?`)) {
      return;
    }

    try {
      const res = await axios.patch(`http://localhost:5000/admin/orders/delete/${order._id}`);
      if (res.data.success) {
        setOrders((prev) => prev.filter((item) => item._id !== order._id));
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      } else {
        alert(res.data.message || 'Xóa đơn hàng thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi xóa đơn hàng');
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesTab = activeTab === 'ALL' || order.orderStatus === activeTab;
    const kw = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !kw ||
      (order.orderCode || '').toLowerCase().includes(kw) ||
      (order.customerSnapshot?.fullName || '').toLowerCase().includes(kw) ||
      (order.customerSnapshot?.phone || '').toLowerCase().includes(kw);

    return matchesTab && matchesSearch;
  });

  const activeRentalCount =
    (summary.counts.CONFIRMED || 0) +
    (summary.counts.SHIPPING || 0) +
    (summary.counts.RENTING || 0) +
    (summary.counts.CHECKING || 0);

  return (
    <div className="order-page-container">
      {/* Header */}
      <div className="order-header-card">
        <div className="order-header-title">
          <h2>Quản lý Đơn Hàng Thuê Trang Phục</h2>
          <span>
            Đang hiển thị: <strong>{filteredOrders.length}</strong> / {orders.length} đơn hàng
          </span>
        </div>

        <div className="order-header-actions">
          <input
            type="text"
            className="order-search-input"
            placeholder="Tìm mã đơn, tên khách, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <button type="button" className="btn-order-refresh" onClick={fetchOrders}>
            Làm mới
          </button>
        </div>
      </div>

      {/* Thống kê */}
      <div className="order-stats-grid">
        <div className="order-stat-card">
          <div className="order-stat-label">Tổng số đơn</div>
          <div className="order-stat-value">{summary.counts.ALL || 0}</div>
        </div>
        <div className="order-stat-card">
          <div className="order-stat-label">Chờ xác nhận</div>
          <div className="order-stat-value amber">{summary.counts.PENDING || 0}</div>
        </div>
        <div className="order-stat-card">
          <div className="order-stat-label">Đang xử lý / Cho thuê</div>
          <div className="order-stat-value blue">{activeRentalCount}</div>
        </div>
        <div className="order-stat-card">
          <div className="order-stat-label">Hoàn tất</div>
          <div className="order-stat-value green">{summary.counts.COMPLETED || 0}</div>
        </div>
        <div className="order-stat-card">
          <div className="order-stat-label">Doanh thu thuê (trừ hủy)</div>
          <div className="order-stat-value green">{formatCurrency(summary.totalRevenue)}</div>
        </div>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="order-tabs-bar">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`order-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <span>{tab.label}</span>
            <span className="order-tab-count">{summary.counts[tab.key] || 0}</span>
          </button>
        ))}
      </div>

      {/* Danh sách đơn hàng */}
      {loading ? (
        <div className="order-state-box">Đang tải danh sách đơn hàng...</div>
      ) : errorMessage ? (
        <div className="order-state-box" style={{ color: '#b91c1c' }}>
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn-order-refresh"
            style={{ marginTop: '10px' }}
            onClick={fetchOrders}
          >
            Thử lại
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="order-state-box">Không có đơn hàng nào phù hợp.</div>
      ) : (
        <div className="order-table-card">
          <table className="order-data-table">
            <thead>
              <tr>
                <th>Mã đơn hàng</th>
                <th>Khách hàng</th>
                <th>Trang phục thuê</th>
                <th>Thời gian thuê</th>
                <th>Tổng tiền</th>
                <th>Thanh toán</th>
                <th>Trạng thái</th>
                <th style={{ width: '140px' }}>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const statusInfo = ORDER_STATUS_CONFIG[order.orderStatus] || {
                  label: order.orderStatus,
                  bg: '#f1f5f9',
                  color: '#334155',
                };
                const firstItem = order.items && order.items[0];
                const extraCount = (order.items?.length || 0) - 1;
                const totalQty = (order.items || []).reduce((s, i) => s + (i.quantity || 1), 0);

                const primaryPayment = getOrderPrimaryPayment(order);
                const payStatusInfo = primaryPayment
                  ? PAYMENT_STATUS_CONFIG[primaryPayment.status] || {
                      label: primaryPayment.status,
                      bg: '#f1f5f9',
                      color: '#334155',
                    }
                  : null;
                const isTerminal = ['COMPLETED', 'CANCELLED'].includes(order.orderStatus);

                return (
                  <tr key={order._id}>
                    <td>
                      <Link href={`/admin/orders/detail/${order._id}`} className="order-code-link">
                        {order.orderCode}
                      </Link>
                      <div className="order-sub-text">
                        Tạo: {formatDate(order.createdAt)}
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>
                        {order.customerSnapshot?.fullName || order.userId?.fullName || '—'}
                      </div>
                      <div className="order-sub-text">
                        {order.customerSnapshot?.phone || order.userId?.phone || '—'}
                      </div>
                      {order.userId?._id && (
                        <div className="order-sub-text">
                          <Link
                            href={`/admin/users/detail/${order.userId._id}`}
                            style={{ color: '#0369a1', textDecoration: 'none' }}
                          >
                            Xem tài khoản
                          </Link>
                        </div>
                      )}
                    </td>

                    <td>
                      {firstItem ? (
                        <div className="order-item-preview">
                          {firstItem.image ? (
                            <img
                              src={firstItem.image}
                              alt={firstItem.title}
                              className="order-item-thumb"
                            />
                          ) : (
                            <div className="order-item-no-img">No img</div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, color: '#1e293b' }}>
                              {firstItem.title}
                            </div>
                            <div className="order-sub-text">
                              Size {firstItem.size} × {firstItem.quantity}
                              {extraCount > 0 ? ` (+${extraCount} mẫu khác)` : ''} • Tổng {totalQty} bộ
                            </div>
                          </div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td>
                      <div>
                        {formatDate(order.rentalPeriod?.startDate)} → {formatDate(order.rentalPeriod?.endDate)}
                      </div>
                      <div className="order-sub-text">
                        {order.rentalPeriod?.rentalDays || 1} ngày thuê
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: 700, color: '#16a34a' }}>
                        Thuê: {formatCurrency(order.pricing?.totalRental)}
                      </div>
                      <div className="order-sub-text">
                        Cọc: {formatCurrency(order.pricing?.totalDeposit)}
                      </div>
                    </td>

                    <td>
                      {primaryPayment ? (
                        <div>
                          <span
                            className="order-status-pill"
                            style={{
                              backgroundColor: payStatusInfo.bg,
                              color: payStatusInfo.color,
                            }}
                          >
                            {payStatusInfo.label}
                          </span>
                          <div className="order-sub-text">
                            {PAYMENT_METHOD_LABELS[primaryPayment.method] || primaryPayment.method}
                          </div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td>
                      <span
                        className="order-status-pill"
                        style={{
                          backgroundColor: statusInfo.bg,
                          color: statusInfo.color,
                        }}
                      >
                        {statusInfo.label}
                      </span>

                      {!isTerminal && (
                        <select
                          className="order-quick-select"
                          value={order.orderStatus}
                          disabled={updatingId === order._id}
                          onChange={(e) => handleQuickStatusChange(order, e.target.value)}
                        >
                          {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                            <option key={key} value={key}>
                              {cfg.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>

                    <td>
                      <div className="order-actions-group">
                        <Link
                          href={`/admin/orders/detail/${order._id}`}
                          className="order-btn order-btn-detail"
                        >
                          Chi tiết
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(order)}
                          className="order-btn order-btn-delete"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

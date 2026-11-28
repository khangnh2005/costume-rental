'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import '@/app/css/admin/orders/style.css';
import {
  ORDER_STATUS_CONFIG,
  ORDER_FLOW_STEPS,
  PAYMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_CONFIG,
  formatCurrency,
  formatDate,
  formatDateTime,
  toDateInputValue,
} from '../../orderConstants';
import SlipModal from '@/app/(client)/components/SlipModal';

export default function OrderDetailPage() {
  const params = useParams();
  const id = params?.id;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // State form xử lý đơn hàng
  const [formState, setFormState] = useState({
    orderStatus: 'PENDING',
    actualReturnDate: '',
    penaltyFee: 0,
    refundDeposit: 0,
    notes: '',
  });
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState({ type: '', text: '' });

  // State thêm giao dịch mới (ví dụ hoàn cọc / thu phạt)
  const [newPaymentForm, setNewPaymentForm] = useState({
    type: 'REFUND',
    amount: '',
    method: 'BANKING',
    transactionCode: '',
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [activeSlip, setActiveSlip] = useState(null);
  const [issuingReturnSlip, setIssuingReturnSlip] = useState(false);

  const syncFormFromOrder = (o) => {
    const rawDate = toDateInputValue(o.rentalPeriod?.actualReturnDate);
    setFormState({
      orderStatus: o.orderStatus || 'PENDING',
      actualReturnDate: rawDate,
      penaltyFee: o.pricing?.penaltyFee || 0,
      refundDeposit: o.pricing?.refundDeposit || 0,
      notes: o.notes || '',
    });
  };

  const fetchOrderDetail = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await axios.get(`http://localhost:5000/admin/orders/detail/${id}`);
      if (res.data.success && res.data.data) {
        setOrder(res.data.data);
        syncFormFromOrder(res.data.data);
      } else {
        setErrorMessage(res.data.message || 'Không tìm thấy đơn hàng');
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Lỗi tải thông tin đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetail();
  }, [id]);

  const handleSaveOrderStatus = async (e) => {
    e.preventDefault();
    setStatusFeedback({ type: '', text: '' });

    const startDateStr = toDateInputValue(order?.rentalPeriod?.startDate);
    if (formState.actualReturnDate && startDateStr && formState.actualReturnDate < startDateStr) {
      setStatusFeedback({
        type: 'error',
        text: `Ngày trả thực tế (${formState.actualReturnDate}) không thể trước ngày bắt đầu thuê (${formatDate(order.rentalPeriod.startDate)})!`,
      });
      return;
    }

    setSavingStatus(true);

    try {
      const res = await axios.patch(
        `http://localhost:5000/admin/orders/update-status/${order._id}`,
        {
          orderStatus: formState.orderStatus,
          actualReturnDate: formState.actualReturnDate || null,
          penaltyFee: Number(formState.penaltyFee) || 0,
          refundDeposit: Number(formState.refundDeposit) || 0,
          notes: formState.notes,
        }
      );

      if (res.data.success && res.data.data) {
        setOrder(res.data.data);
        syncFormFromOrder(res.data.data);
        setStatusFeedback({
          type: 'success',
          text: res.data.message || 'Cập nhật đơn hàng thành công!',
        });
      } else {
        setStatusFeedback({
          type: 'error',
          text: res.data.message || 'Cập nhật thất bại',
        });
      }
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật đơn hàng',
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleConfirmPayment = async (paymentId) => {
    try {
      const res = await axios.patch(
        `http://localhost:5000/admin/orders/update-payment/${order._id}`,
        {
          paymentId,
          status: 'PAID',
        }
      );
      if (res.data.success && res.data.data) {
        setOrder(res.data.data);
      } else {
        alert(res.data.message || 'Cập nhật thanh toán thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật thanh toán');
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!newPaymentForm.amount || Number(newPaymentForm.amount) <= 0) {
      alert('Vui lòng nhập số tiền hợp lệ');
      return;
    }

    setSavingPayment(true);
    try {
      const res = await axios.patch(
        `http://localhost:5000/admin/orders/update-payment/${order._id}`,
        {
          newPayment: {
            type: newPaymentForm.type,
            amount: Number(newPaymentForm.amount),
            method: newPaymentForm.method,
            status: 'PAID',
            transactionCode: newPaymentForm.transactionCode,
          },
        }
      );

      if (res.data.success && res.data.data) {
        setOrder(res.data.data);
        setNewPaymentForm({
          type: 'REFUND',
          amount: '',
          method: 'BANKING',
          transactionCode: '',
        });
      } else {
        alert(res.data.message || 'Thêm giao dịch thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi thêm giao dịch thanh toán');
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return <div className="order-state-box">Đang tải chi tiết đơn hàng...</div>;
  }

  if (errorMessage || !order) {
    return (
      <div className="order-state-box" style={{ color: '#b91c1c' }}>
        <p>{errorMessage || 'Không tìm thấy đơn hàng'}</p>
        <Link href="/admin/orders" className="btn-back-list" style={{ display: 'inline-block', marginTop: '12px' }}>
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  const statusInfo = ORDER_STATUS_CONFIG[order.orderStatus] || {
    label: order.orderStatus,
    bg: '#f1f5f9',
    color: '#334155',
  };
  const currentStepIndex = ORDER_FLOW_STEPS.indexOf(order.orderStatus);
  const isTerminal = ['COMPLETED', 'CANCELLED'].includes(order.orderStatus);
  const minReturnDate = toDateInputValue(order.rentalPeriod?.startDate);
  const actualReturnDateStr = toDateInputValue(order.rentalPeriod?.actualReturnDate);
  const hasInvalidActualReturn =
    Boolean(actualReturnDateStr && minReturnDate && actualReturnDateStr < minReturnDate);
  const suggestedRefund = Math.max(
    0,
    (Number(order.pricing?.totalDeposit) || 0) - (Number(formState.penaltyFee) || 0)
  );

  return (
    <div className="order-detail-container">
      {/* Top Bar */}
      <div className="order-detail-top-bar">
        <div className="order-detail-top-left">
          <h2>
            Đơn hàng #{order.orderCode}
            <span
              className="order-status-pill"
              style={{ backgroundColor: statusInfo.bg, color: statusInfo.color }}
            >
              {statusInfo.label}
            </span>
          </h2>
          <span>Ngày đặt: {formatDateTime(order.createdAt)}</span>
        </div>

        <Link href="/admin/orders" className="btn-back-list">
          ← Quay lại danh sách
        </Link>
      </div>

      {/* Thanh tiến trình đơn hàng */}
      <div className="order-stepper-card">
        {order.orderStatus === 'CANCELLED' ? (
          <div className="order-cancelled-banner">
            Đơn hàng này đã bị hủy. Số lượng trang phục trong đơn đã được hoàn lại kho.
          </div>
        ) : (
          <div className="order-stepper">
            {ORDER_FLOW_STEPS.map((stepKey, idx) => {
              const stepState =
                idx < currentStepIndex ? 'done' : idx === currentStepIndex ? 'current' : '';
              return (
                <div key={stepKey} className={`stepper-step ${stepState}`}>
                  <div className="stepper-dot">{idx < currentStepIndex ? '✓' : idx + 1}</div>
                  <div className="stepper-label">{ORDER_STATUS_CONFIG[stepKey].label}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grid nội dung chính */}
      <div className="order-detail-grid">
        {/* Cột trái: Sản phẩm + Thanh toán */}
        <div className="order-detail-column">
          {/* Danh sách trang phục */}
          <div className="order-panel">
            <div className="order-panel-header">
              Danh sách Trang phục thuê ({order.items?.length || 0} dòng)
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="order-items-table">
                <thead>
                  <tr>
                    <th>Trang phục</th>
                    <th>Size</th>
                    <th>SL</th>
                    <th>Giá thuê/ngày</th>
                    <th>Tiền cọc/bộ</th>
                    <th>Thành tiền thuê</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <div className="order-item-preview">
                          {item.image ? (
                            <img src={item.image} alt={item.title} className="order-item-thumb" />
                          ) : (
                            <div className="order-item-no-img">No img</div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, color: '#1e293b' }}>{item.title}</div>
                            {item.costumeId && (
                              <Link
                                href={`/admin/costumes/detail/${item.costumeId}`}
                                style={{ fontSize: '12px', color: '#0369a1', textDecoration: 'none' }}
                              >
                                Xem trang phục
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{item.size || 'FreeSize'}</strong>
                      </td>
                      <td>{item.quantity}</td>
                      <td>{formatCurrency(item.dailyPrice)}</td>
                      <td>{formatCurrency(item.depositPrice)}</td>
                      <td style={{ fontWeight: 700, color: '#16a34a' }}>
                        {formatCurrency(item.subtotalRental)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tổng kết tài chính */}
          <div className="order-panel">
            <div className="order-panel-header">Chi tiết Thanh toán & Tiền cọc</div>
            <div className="order-panel-body">
              <div className="order-kv-row">
                <span className="order-kv-label">Tổng tiền thuê ({order.rentalPeriod?.rentalDays || 1} ngày)</span>
                <span className="order-kv-value">{formatCurrency(order.pricing?.totalRental)}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Tổng tiền cọc thế chân</span>
                <span className="order-kv-value">{formatCurrency(order.pricing?.totalDeposit)}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Phí phạt phát sinh (trễ hạn / hư hỏng)</span>
                <span className="order-kv-value" style={{ color: '#dc2626' }}>
                  {formatCurrency(order.pricing?.penaltyFee)}
                </span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Tiền cọc đã / sẽ hoàn lại khách</span>
                <span className="order-kv-value" style={{ color: '#0369a1' }}>
                  {formatCurrency(order.pricing?.refundDeposit)}
                </span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label" style={{ fontWeight: 700, color: '#1e293b' }}>
                  Tổng thanh toán ban đầu
                </span>
                <span className="order-kv-value" style={{ color: '#16a34a', fontSize: '16px' }}>
                  {formatCurrency(order.pricing?.totalPayment)}
                </span>
              </div>
            </div>
          </div>

          {/* Lịch sử giao dịch */}
          <div className="order-panel">
            <div className="order-panel-header">Lịch sử Giao dịch</div>
            <div className="order-panel-body" style={{ padding: 0 }}>
              <table className="order-items-table">
                <thead>
                  <tr>
                    <th>Loại giao dịch</th>
                    <th>Phương thức</th>
                    <th>Số tiền</th>
                    <th>Mã GD</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {order.payments && order.payments.length > 0 ? (
                    order.payments.map((pay) => {
                      const pStatus = PAYMENT_STATUS_CONFIG[pay.status] || {
                        label: pay.status,
                        bg: '#f1f5f9',
                        color: '#334155',
                      };
                      return (
                        <tr key={pay._id}>
                          <td>{PAYMENT_TYPE_LABELS[pay.type] || pay.type}</td>
                          <td>{PAYMENT_METHOD_LABELS[pay.method] || pay.method}</td>
                          <td style={{ fontWeight: 600 }}>{formatCurrency(pay.amount)}</td>
                          <td>{pay.transactionCode || '—'}</td>
                          <td>
                            <span
                              className="order-status-pill"
                              style={{ backgroundColor: pStatus.bg, color: pStatus.color }}
                            >
                              {pStatus.label}
                            </span>
                          </td>
                          <td>
                            {pay.status === 'PENDING' && (
                              <button
                                type="button"
                                className="btn-order-mini btn-order-confirm-pay"
                                onClick={() => handleConfirmPayment(pay._id)}
                              >
                                Xác nhận đã thu
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>
                        Chưa có giao dịch thanh toán nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Form ghi nhận thêm giao dịch (hoàn cọc / thu phạt) */}
              <form
                onSubmit={handleAddPayment}
                style={{
                  padding: '16px 20px',
                  borderTop: '1px solid #f1f5f9',
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                  background: '#f8fafc',
                }}
              >
                <div style={{ flex: '1 1 130px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Loại GD
                  </label>
                  <select
                    className="order-form-control"
                    value={newPaymentForm.type}
                    onChange={(e) => setNewPaymentForm((p) => ({ ...p, type: e.target.value }))}
                  >
                    <option value="REFUND">Hoàn cọc</option>
                    <option value="PENALTY">Thu phí phạt</option>
                    <option value="DEPOSIT_AND_RENTAL">Thu thuê &amp; cọc</option>
                  </select>
                </div>

                <div style={{ flex: '1 1 130px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Số tiền (đ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="order-form-control"
                    placeholder="VD: 340000"
                    value={newPaymentForm.amount}
                    onChange={(e) => setNewPaymentForm((p) => ({ ...p, amount: e.target.value }))}
                  />
                </div>

                <div style={{ flex: '1 1 120px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Phương thức
                  </label>
                  <select
                    className="order-form-control"
                    value={newPaymentForm.method}
                    onChange={(e) => setNewPaymentForm((p) => ({ ...p, method: e.target.value }))}
                  >
                    <option value="CASH">Tiền mặt</option>
                    <option value="BANKING">Chuyển khoản</option>
                    <option value="VNPAY">VNPAY</option>
                    <option value="MOMO">MoMo</option>
                  </select>
                </div>

                <div style={{ flex: '1 1 130px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Mã giao dịch
                  </label>
                  <input
                    type="text"
                    className="order-form-control"
                    placeholder="Tùy chọn"
                    value={newPaymentForm.transactionCode}
                    onChange={(e) =>
                      setNewPaymentForm((p) => ({ ...p, transactionCode: e.target.value }))
                    }
                  />
                </div>

                <button
                  type="submit"
                  className="btn-order-save"
                  style={{ width: 'auto', padding: '9px 14px' }}
                  disabled={savingPayment}
                >
                  {savingPayment ? 'Đang lưu...' : '+ Ghi nhận GD'}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Cột phải: Thông tin khách hàng, lịch thuê & Xử lý đơn */}
        <div className="order-detail-column">
          {/* Thông tin khách hàng */}
          <div className="order-panel">
            <div className="order-panel-header">Thông tin Khách hàng</div>
            <div className="order-panel-body">
              <div className="order-kv-row">
                <span className="order-kv-label">Người nhận</span>
                <span className="order-kv-value">{order.customerSnapshot?.fullName || '—'}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Số điện thoại</span>
                <span className="order-kv-value">{order.customerSnapshot?.phone || '—'}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Địa chỉ giao nhận</span>
                <span className="order-kv-value">
                  {order.customerSnapshot?.shippingAddress || 'Nhận tại cửa hàng'}
                </span>
              </div>
              {order.userId && (
                <div className="order-kv-row">
                  <span className="order-kv-label">Tài khoản</span>
                  <span className="order-kv-value">
                    <Link
                      href={`/admin/users/detail/${order.userId._id}`}
                      style={{ color: '#0d6efd', textDecoration: 'none' }}
                    >
                      {order.userId.email || order.userId.fullName}
                    </Link>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Thời gian thuê */}
          <div className="order-panel">
            <div className="order-panel-header">Thời gian Thuê đồ</div>
            <div className="order-panel-body">
              <div className="order-kv-row">
                <span className="order-kv-label">Ngày bắt đầu</span>
                <span className="order-kv-value">{formatDate(order.rentalPeriod?.startDate)}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Ngày trả dự kiến</span>
                <span className="order-kv-value">{formatDate(order.rentalPeriod?.endDate)}</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Số ngày thuê</span>
                <span className="order-kv-value">{order.rentalPeriod?.rentalDays || 1} ngày</span>
              </div>
              <div className="order-kv-row">
                <span className="order-kv-label">Ngày trả thực tế</span>
                <span
                  className="order-kv-value"
                  style={hasInvalidActualReturn ? { color: '#dc2626', fontWeight: 600 } : undefined}
                >
                  {order.rentalPeriod?.actualReturnDate
                    ? formatDate(order.rentalPeriod.actualReturnDate)
                    : 'Chưa trả'}
                  {hasInvalidActualReturn && ' (Trước ngày bắt đầu!)'}
                </span>
              </div>
            </div>
          </div>

          {/* Khung xử lý đơn cho Admin */}
          <div className="order-panel">
            <div className="order-panel-header">Xử lý &amp; Cập nhật Đơn hàng</div>
            <form className="order-panel-body" onSubmit={handleSaveOrderStatus}>
              {statusFeedback.text && (
                <div className={`order-alert ${statusFeedback.type}`}>
                  {statusFeedback.text}
                </div>
              )}

              <div className="order-form-group">
                <label htmlFor="orderStatus">Trạng thái đơn hàng</label>
                <select
                  id="orderStatus"
                  className="order-form-control"
                  value={formState.orderStatus}
                  disabled={isTerminal}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, orderStatus: e.target.value }))
                  }
                >
                  {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
                {isTerminal && (
                  <small style={{ color: '#64748b', fontSize: '12px' }}>
                    Đơn đã kết thúc nên trạng thái được khóa để bảo toàn tồn kho.
                  </small>
                )}
              </div>

              <div className="order-form-group">
                <label htmlFor="actualReturnDate">Ngày trả thực tế</label>
                <input
                  id="actualReturnDate"
                  type="date"
                  min={minReturnDate || undefined}
                  className="order-form-control"
                  value={formState.actualReturnDate}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, actualReturnDate: e.target.value }))
                  }
                />
                {minReturnDate && (
                  <small style={{ color: '#64748b', fontSize: '12px' }}>
                    Phải từ ngày bắt đầu thuê ({formatDate(order.rentalPeriod?.startDate)}) trở đi.
                  </small>
                )}
              </div>

              <div className="order-form-group">
                <label htmlFor="penaltyFee">Phí phạt phát sinh (đ)</label>
                <input
                  id="penaltyFee"
                  type="number"
                  min="0"
                  className="order-form-control"
                  value={formState.penaltyFee}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, penaltyFee: e.target.value }))
                  }
                />
              </div>

              <div className="order-form-group">
                <label htmlFor="refundDeposit">
                  Tiền hoàn cọc (đ)
                  <button
                    type="button"
                    onClick={() =>
                      setFormState((prev) => ({ ...prev, refundDeposit: suggestedRefund }))
                    }
                    style={{
                      marginLeft: '8px',
                      fontSize: '11px',
                      color: '#0d6efd',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Tự tính ({formatCurrency(suggestedRefund)})
                  </button>
                </label>
                <input
                  id="refundDeposit"
                  type="number"
                  min="0"
                  className="order-form-control"
                  value={formState.refundDeposit}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, refundDeposit: e.target.value }))
                  }
                />
              </div>

              <div className="order-form-group">
                <label htmlFor="notes">Ghi chú xử lý</label>
                <textarea
                  id="notes"
                  rows={3}
                  className="order-form-control"
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, notes: e.target.value }))
                  }
                />
              </div>

              <button type="submit" className="btn-order-save" disabled={savingStatus}>
                {savingStatus ? 'Đang cập nhật...' : 'Lưu cập nhật đơn hàng'}
              </button>
            </form>
          </div>

          {/* Phiếu thuê & Phiếu trả */}
          <div className="order-panel">
            <div className="order-panel-header">Phiếu Thuê &amp; Phiếu Trả</div>
            <div className="order-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#1e293b' }}>
                    📄 Phiếu thuê trang phục
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                    {order.rentalSlip ? `Mã: ${order.rentalSlip.slipCode}` : 'Chưa có phiếu thuê'}
                  </div>
                </div>
                {order.rentalSlip && (
                  <button
                    type="button"
                    className="btn-back-list"
                    style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}
                    onClick={() => setActiveSlip(order.rentalSlip)}
                  >
                    Xem phiếu thuê
                  </button>
                )}
              </div>

              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#1e293b' }}>
                    ✅ Phiếu trả trang phục
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                    {order.returnSlip
                      ? `Mã: ${order.returnSlip.slipCode} (${order.returnSlip.isOnTime ? 'Đúng hạn' : 'Quá hạn'})`
                      : order.orderStatus === 'COMPLETED'
                      ? 'Đơn đã hoàn tất — có thể lập & gửi phiếu trả'
                      : 'Sẽ tự động lập & gửi khi hoàn tất trả đúng hạn'}
                  </div>
                </div>
                {order.returnSlip ? (
                  <button
                    type="button"
                    className="btn-back-list"
                    style={{ background: '#ecfdf5', color: '#15803d', borderColor: '#a7f3d0' }}
                    onClick={() => setActiveSlip(order.returnSlip)}
                  >
                    Xem phiếu trả
                  </button>
                ) : order.orderStatus === 'COMPLETED' ? (
                  <button
                    type="button"
                    className="btn-order-save"
                    style={{ width: 'auto', padding: '8px 14px', fontSize: '13px' }}
                    disabled={issuingReturnSlip}
                    onClick={async () => {
                      setIssuingReturnSlip(true);
                      try {
                        const res = await axios.post(
                          `http://localhost:5000/admin/slips/return/${order._id}`
                        );
                        if (res.data.success && res.data.data) {
                          setOrder((prev) => ({ ...prev, returnSlip: res.data.data }));
                          setStatusFeedback({
                            type: 'success',
                            text: res.data.message,
                          });
                        }
                      } catch (err) {
                        alert(err.response?.data?.message || 'Lỗi khi lập phiếu trả');
                      } finally {
                        setIssuingReturnSlip(false);
                      }
                    }}
                  >
                    {issuingReturnSlip ? 'Đang gửi...' : 'Lập & Gửi Phiếu Trả'}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {activeSlip && (
        <SlipModal slip={activeSlip} onClose={() => setActiveSlip(null)} />
      )}
    </div>
  );
}

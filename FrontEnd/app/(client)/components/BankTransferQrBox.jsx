'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { apiGet, apiPost } from '@/app/lib/api';

const DEFAULT_BANK = {
  bankId: 'STB',
  bankName: 'Sacombank (STB)',
  accountNo: '0795194615',
  accountName: 'NGUYEN HOANG KHANG',
};

function buildFallbackQrUrl(amount, transferContent) {
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo: transferContent || '',
    accountName: DEFAULT_BANK.accountName,
  });
  return `https://img.vietqr.io/image/${DEFAULT_BANK.bankId}-${DEFAULT_BANK.accountNo}-compact2.png?${params.toString()}`;
}

function calcSecondsLeft(expiresAt) {
  if (!expiresAt) return 10 * 60;
  const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
  return Math.max(0, diff);
}

function formatCountdown(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const formatPrice = (val) => new Intl.NumberFormat('vi-VN').format(val || 0);

/**
 * Cập nhật trạng thái đã thanh toán vào object đơn hàng ở state phía client
 */
export function applyPaymentSuccessToOrder(order, data) {
  if (!order) return order;
  const nextPayments =
    Array.isArray(order.payments) && order.payments.length > 0
      ? order.payments.map((p, idx) =>
          idx === 0
            ? {
                ...p,
                status: 'PAID',
                transactionCode:
                  data?.transactionCode || p.transactionCode || '',
                paidAt: data?.paidAt || new Date().toISOString(),
              }
            : p
        )
      : order.payments;

  return {
    ...order,
    orderStatus: order.orderStatus === 'PENDING' ? 'CONFIRMED' : order.orderStatus,
    payments: nextPayments,
    paymentQr: data?.paymentQr || order.paymentQr,
  };
}

export default function BankTransferQrBox({
  order,
  token,
  onPaymentSuccess,
}) {
  const initialQr = order?.paymentQr || null;
  const primaryPayment = Array.isArray(order?.payments) ? order.payments[0] : null;
  const initialStatus =
    initialQr?.paymentStatus || primaryPayment?.status || 'PENDING';
  const initialExpiresAt =
    initialQr?.expiresAt ||
    primaryPayment?.expiresAt ||
    new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const [paymentStatus, setPaymentStatus] = useState(initialStatus);
  const [qrInfo, setQrInfo] = useState(() => ({
    bankName: initialQr?.bankName || DEFAULT_BANK.bankName,
    accountNo: initialQr?.accountNo || DEFAULT_BANK.accountNo,
    accountName: initialQr?.accountName || DEFAULT_BANK.accountName,
    amount:
      initialQr?.amount ??
      primaryPayment?.amount ??
      order?.pricing?.totalPayment ??
      0,
    transferContent: initialQr?.transferContent || order?.orderCode || '',
    qrUrl:
      initialQr?.qrUrl ||
      buildFallbackQrUrl(
        initialQr?.amount ?? order?.pricing?.totalPayment ?? 0,
        order?.orderCode || ''
      ),
    expiresAt: initialExpiresAt,
    transactionCode:
      initialQr?.transactionCode || primaryPayment?.transactionCode || '',
    paidAt: initialQr?.paidAt || primaryPayment?.paidAt || null,
  }));

  const [secondsLeft, setSecondsLeft] = useState(() =>
    initialStatus === 'PAID' ? 0 : calcSecondsLeft(initialExpiresAt)
  );
  const [checking, setChecking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(null);
  const notifiedPaidRef = useRef(initialStatus === 'PAID');
  const onPaymentSuccessRef = useRef(onPaymentSuccess);

  useEffect(() => {
    onPaymentSuccessRef.current = onPaymentSuccess;
  }, [onPaymentSuccess]);

  const isExpired = paymentStatus === 'PENDING' && secondsLeft <= 0;

  // Đồng bộ nếu order prop thay đổi
  useEffect(() => {
    if (!order?._id) return;
    const nextQr = order.paymentQr || null;
    const nextPay = Array.isArray(order.payments) ? order.payments[0] : null;
    const nextStatus = nextQr?.paymentStatus || nextPay?.status || 'PENDING';
    const nextExp =
      nextQr?.expiresAt ||
      nextPay?.expiresAt ||
      new Date(Date.now() + 10 * 60 * 1000).toISOString();

    setPaymentStatus(nextStatus);
    setQrInfo({
      bankName: nextQr?.bankName || DEFAULT_BANK.bankName,
      accountNo: nextQr?.accountNo || DEFAULT_BANK.accountNo,
      accountName: nextQr?.accountName || DEFAULT_BANK.accountName,
      amount:
        nextQr?.amount ?? nextPay?.amount ?? order.pricing?.totalPayment ?? 0,
      transferContent: nextQr?.transferContent || order.orderCode || '',
      qrUrl:
        nextQr?.qrUrl ||
        buildFallbackQrUrl(
          nextQr?.amount ?? order.pricing?.totalPayment ?? 0,
          order.orderCode || ''
        ),
      expiresAt: nextExp,
      transactionCode:
        nextQr?.transactionCode || nextPay?.transactionCode || '',
      paidAt: nextQr?.paidAt || nextPay?.paidAt || null,
    });
    setSecondsLeft(nextStatus === 'PAID' ? 0 : calcSecondsLeft(nextExp));
    notifiedPaidRef.current = nextStatus === 'PAID';
  }, [order?._id]);

  // Đếm ngược 10 phút
  useEffect(() => {
    if (paymentStatus !== 'PENDING' || !qrInfo.expiresAt) return;
    const timer = setInterval(() => {
      setSecondsLeft(calcSecondsLeft(qrInfo.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [paymentStatus, qrInfo.expiresAt]);

  const orderId = order?._id;

  const checkPaymentStatus = useCallback(
    async ({ manual = false } = {}) => {
      if (!orderId || !token) return;
      if (manual) {
        setChecking(true);
        setStatusNotice('');
      }
      try {
        const endpoint = manual
          ? `/client/orders/${orderId}/payment-status?sync=1`
          : `/client/orders/${orderId}/payment-status`;
        const res = await apiGet(endpoint, {
          Authorization: `Bearer ${token}`,
        });
        if (res?.success && res.data) {
          const data = res.data;
          if (typeof data.autoSyncEnabled === 'boolean') {
            setAutoSyncEnabled(data.autoSyncEnabled);
          }
          if (data.paymentStatus === 'PAID') {
            setStatusNotice('');
            setPaymentStatus('PAID');
            setQrInfo((prev) => ({
              ...prev,
              transactionCode: data.transactionCode || prev.transactionCode,
              paidAt: data.paidAt || new Date().toISOString(),
            }));
            setSecondsLeft(0);
            if (!notifiedPaidRef.current) {
              notifiedPaidRef.current = true;
              window.dispatchEvent(new Event('hk-notifications-updated'));
              onPaymentSuccessRef.current?.(data);
            }
          } else if (manual) {
            if (data.autoSyncEnabled === false) {
              setStatusNotice(
                'Hệ thống chưa cấu hình SEPAY_API_TOKEN nên chưa thể tự động đồng bộ từ ngân hàng. Vui lòng liên hệ nhân viên hoặc kiểm tra cấu hình SePay.'
              );
            } else if (data.syncError) {
              setStatusNotice(
                `Tạm thời chưa đồng bộ được từ ngân hàng (${data.syncError}). Hệ thống sẽ tiếp tục tự động kiểm tra.`
              );
            } else {
              setStatusNotice(
                'Chưa ghi nhận giao dịch mới từ ngân hàng. Nếu bạn vừa chuyển khoản xong, vui lòng đợi 5–15 giây để hệ thống tự động xác nhận.'
              );
            }
          }
        }
      } catch {
        if (manual) {
          setStatusNotice('Không thể kiểm tra trạng thái lúc này. Vui lòng thử lại.');
        }
      } finally {
        if (manual) setChecking(false);
      }
    },
    [orderId, token]
  );

  // Tự động kiểm tra ngay khi mở và lặp lại mỗi 4 giây khi QR còn hiệu lực
  useEffect(() => {
    if (paymentStatus !== 'PENDING' || isExpired || !orderId || !token) {
      return;
    }
    const immediateTimer = setTimeout(() => {
      checkPaymentStatus({ manual: false });
    }, 0);
    const poll = setInterval(() => {
      checkPaymentStatus({ manual: false });
    }, 4000);
    return () => {
      clearTimeout(immediateTimer);
      clearInterval(poll);
    };
  }, [paymentStatus, isExpired, orderId, token, checkPaymentStatus]);

  const handleRefreshQr = async () => {
    if (!order?._id || !token) return;
    setRefreshing(true);
    setStatusNotice('');
    try {
      const res = await apiPost(
        `/client/orders/${order._id}/refresh-qr`,
        {},
        { Authorization: `Bearer ${token}` }
      );
      if (res?.success && res.data) {
        const next = res.data;
        setQrInfo((prev) => ({
          ...prev,
          qrUrl: next.qrUrl || prev.qrUrl,
          expiresAt: next.expiresAt,
        }));
        setSecondsLeft(calcSecondsLeft(next.expiresAt));
      } else {
        setStatusNotice(res?.message || 'Không thể tạo lại mã QR.');
      }
    } catch (err) {
      setStatusNotice(
        err.response?.data?.message || 'Lỗi khi tạo lại mã QR mới.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopy = async (label, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  if (!order) return null;

  // Trạng thái đã thanh toán thành công
  if (paymentStatus === 'PAID') {
    return (
      <div
        style={{
          background: '#ecfdf5',
          border: '1.5px solid #34d399',
          borderRadius: '14px',
          padding: '18px',
          margin: '16px 0',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '36px', marginBottom: '6px' }}>✅</div>
        <div
          style={{
            fontWeight: 800,
            fontSize: '16px',
            color: '#065f46',
            marginBottom: '6px',
          }}
        >
          Thanh Toán Chuyển Khoản Thành Công!
        </div>
        <p style={{ fontSize: '13.5px', color: '#047857', margin: '0 0 10px 0' }}>
          Hệ thống đã nhận đủ{' '}
          <strong>{formatPrice(qrInfo.amount)} đ</strong> cho đơn{' '}
          <strong>{qrInfo.transferContent}</strong> và gửi thông báo xác nhận cho bạn.
        </p>
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'center',
            fontSize: '12.5px',
            color: '#065f46',
            background: '#d1fae5',
            padding: '6px 12px',
            borderRadius: '8px',
          }}
        >
          {qrInfo.transactionCode && (
            <span>
              Mã GD: <strong>{qrInfo.transactionCode}</strong>
            </span>
          )}
          {qrInfo.paidAt && (
            <span>
              Thời gian:{' '}
              <strong>{new Date(qrInfo.paidAt).toLocaleString('vi-VN')}</strong>
            </span>
          )}
        </div>
      </div>
    );
  }

  const isLowTime = secondsLeft > 0 && secondsLeft <= 120;

  return (
    <div
      style={{
        background: '#eff6ff',
        border: '1.5px solid #bfdbfe',
        borderRadius: '14px',
        padding: '16px',
        textAlign: 'left',
        margin: '16px 0',
        fontSize: '13.5px',
      }}
    >
      {/* Header + Countdown */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
          marginBottom: '12px',
        }}
      >
        <div style={{ fontWeight: 800, color: '#1e40af', fontSize: '14.5px' }}>
          💳 Quét Mã VietQR Để Thanh Toán
        </div>
        <div
          style={{
            padding: '4px 10px',
            borderRadius: '999px',
            fontWeight: 800,
            fontSize: '12.5px',
            background: isExpired
              ? '#fee2e2'
              : isLowTime
              ? '#fef3c7'
              : '#dbeafe',
            color: isExpired
              ? '#b91c1c'
              : isLowTime
              ? '#b45309'
              : '#1d4ed8',
          }}
        >
          {isExpired
            ? '⏰ Mã QR đã hết hạn'
            : `⏳ Hết hạn sau: ${formatCountdown(secondsLeft)}`}
        </div>
      </div>

      {/* Nội dung QR + Thông tin tài khoản */}
      <div
        style={{
          display: 'flex',
          gap: '16px',
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {/* Khung QR */}
        <div
          style={{
            position: 'relative',
            width: '210px',
            background: '#ffffff',
            borderRadius: '12px',
            padding: '10px',
            border: '1px solid #cbd5e1',
            textAlign: 'center',
            flexShrink: 0,
          }}
        >
          <img
            src={qrInfo.qrUrl}
            alt={`VietQR ${qrInfo.transferContent}`}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: '8px',
              display: 'block',
              filter: isExpired ? 'blur(5px) grayscale(1)' : 'none',
              opacity: isExpired ? 0.45 : 1,
            }}
          />
          {isExpired && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255,255,255,0.82)',
                borderRadius: '12px',
                padding: '12px',
                gap: '8px',
              }}
            >
              <div style={{ fontWeight: 800, color: '#b91c1c', fontSize: '13px' }}>
                Mã QR đã hết hạn (10 phút)
              </div>
              <button
                type="button"
                onClick={handleRefreshQr}
                disabled={refreshing}
                style={{
                  background: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: refreshing ? 'wait' : 'pointer',
                  width: '100%',
                }}
              >
                {refreshing ? 'Đang tạo...' : '🔄 Tạo lại mã QR mới'}
              </button>
              <button
                type="button"
                onClick={() => checkPaymentStatus({ manual: true })}
                disabled={checking}
                style={{
                  background: '#ffffff',
                  color: '#1d4ed8',
                  border: '1px solid #93c5fd',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontWeight: 700,
                  fontSize: '11.5px',
                  cursor: checking ? 'wait' : 'pointer',
                  width: '100%',
                }}
              >
                {checking ? 'Đang kiểm tra...' : 'Tôi đã chuyển khoản, kiểm tra lại'}
              </button>
            </div>
          )}
        </div>

        {/* Chi tiết chuyển khoản tự động điền từ QR */}
        <div style={{ flex: '1 1 220px', display: 'grid', gap: '6px', color: '#1e293b' }}>
          <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '2px' }}>
            Mở app ngân hàng bất kỳ & quét mã QR. Hệ thống tự động điền đúng số tiền & nội dung:
          </div>
          <div>
            Ngân hàng: <strong>{qrInfo.bankName}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>
              Số tài khoản: <strong>{qrInfo.accountNo}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('stk', qrInfo.accountNo)}
              style={{
                fontSize: '11.5px',
                padding: '2px 7px',
                borderRadius: '6px',
                border: '1px solid #93c5fd',
                background: '#ffffff',
                color: '#1d4ed8',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {copiedField === 'stk' ? 'Đã chép' : 'Sao chép'}
            </button>
          </div>
          <div>
            Chủ tài khoản: <strong>{qrInfo.accountName}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>
              Số tiền:{' '}
              <strong style={{ color: '#dc2626', fontSize: '15px' }}>
                {formatPrice(qrInfo.amount)} đ
              </strong>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('amount', qrInfo.amount)}
              style={{
                fontSize: '11.5px',
                padding: '2px 7px',
                borderRadius: '6px',
                border: '1px solid #93c5fd',
                background: '#ffffff',
                color: '#1d4ed8',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {copiedField === 'amount' ? 'Đã chép' : 'Sao chép'}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>
              Nội dung CK:{' '}
              <strong style={{ color: '#2563eb' }}>{qrInfo.transferContent}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('content', qrInfo.transferContent)}
              style={{
                fontSize: '11.5px',
                padding: '2px 7px',
                borderRadius: '6px',
                border: '1px solid #93c5fd',
                background: '#ffffff',
                color: '#1d4ed8',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {copiedField === 'content' ? 'Đã chép' : 'Sao chép'}
            </button>
          </div>

          {/* Nút kiểm tra thủ công */}
          {!isExpired && (
            <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => checkPaymentStatus({ manual: true })}
                disabled={checking}
                style={{
                  background: '#1d4ed8',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '7px 12px',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: checking ? 'wait' : 'pointer',
                }}
              >
                {checking ? 'Đang kiểm tra...' : '🔄 Tôi đã chuyển khoản'}
              </button>
              <span
                style={{
                  fontSize: '11.5px',
                  color: autoSyncEnabled === false ? '#b45309' : '#047857',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: autoSyncEnabled === false ? '#f59e0b' : '#10b981',
                    display: 'inline-block',
                  }}
                />
                {autoSyncEnabled === false
                  ? 'Chờ xác nhận thủ công (chưa bật SePay API)'
                  : 'Tự động kiểm tra giao dịch mỗi 4 giây'}
              </span>
            </div>
          )}
        </div>
      </div>

      {statusNotice && (
        <div
          style={{
            marginTop: '10px',
            padding: '8px 12px',
            borderRadius: '8px',
            background: '#fefce8',
            border: '1px solid #fde047',
            color: '#854d0e',
            fontSize: '12.5px',
          }}
        >
          {statusNotice}
        </div>
      )}
    </div>
  );
}

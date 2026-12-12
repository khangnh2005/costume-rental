const RentalOrder = require('../models/client/order.model');
const {
  getBankConfig,
  extractOrderCodeFromText,
  markOrderPaymentPaid,
} = require('./paymentHelper');

let inFlightSyncPromise = null;
let lastSyncAt = 0;
let lastSyncError = null;
let bgTimer = null;

/**
 * Đọc cấu hình kết nối SePay từ biến môi trường
 */
function getSepayConfig() {
  return {
    apiToken: (process.env.SEPAY_API_TOKEN || '').trim(),
    apiUrl: (
      process.env.SEPAY_API_URL ||
      'https://my.sepay.vn/userapi/transactions/list'
    ).trim(),
    accountNumber: (
      process.env.SEPAY_ACCOUNT_NUMBER ||
      getBankConfig().accountNo ||
      ''
    ).trim(),
    syncIntervalMs: Math.max(
      1500,
      Number(process.env.SEPAY_SYNC_INTERVAL_MS) || 4000
    ),
    forceMinIntervalMs: 1500,
    lookbackLimit: Math.min(
      100,
      Math.max(5, Number(process.env.SEPAY_LOOKBACK_LIMIT) || 20)
    ),
    bgIntervalMs: Math.max(
      5000,
      Number(process.env.SEPAY_BG_INTERVAL_MS) || 15000
    ),
  };
}

/**
 * Kiểm tra đã cấu hình SEPAY_API_TOKEN hay chưa
 */
function isSepayApiConfigured() {
  return Boolean(getSepayConfig().apiToken);
}

/**
 * Chuẩn hóa danh sách giao dịch từ phản hồi SePay API v1 (transactions) và v2 (data)
 * Chỉ giữ lại các giao dịch tiền vào có số tiền > 0
 */
function normalizeSepayTransactions(payload) {
  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const normalized = [];

  // Định dạng SePay API v1: { transactions: [...] }
  if (Array.isArray(payload.transactions)) {
    for (const tx of payload.transactions) {
      if (!tx || typeof tx !== 'object') continue;
      const amountIn = Number(tx.amount_in ?? 0);
      const amountOut = Number(tx.amount_out ?? 0);
      if (amountOut > 0 || !(amountIn > 0)) {
        continue;
      }

      normalized.push({
        amount: amountIn,
        content: String(tx.transaction_content || tx.content || '').trim(),
        code: String(tx.code || '').trim(),
        transactionCode: String(tx.reference_number || tx.id || '').trim(),
        accountNumber: String(tx.account_number || '').trim(),
        subAccount: String(tx.sub_account || '').trim(),
        transactionDate: String(tx.transaction_date || '').trim(),
      });
    }
    return normalized;
  }

  // Định dạng SePay API v2: { data: [...] }
  if (Array.isArray(payload.data)) {
    for (const tx of payload.data) {
      if (!tx || typeof tx !== 'object') continue;
      const transferType = String(tx.transfer_type || '').trim().toLowerCase();
      if (!['in', 'credit'].includes(transferType)) {
        continue;
      }

      const amount = Number(tx.amount ?? 0);
      if (!(amount > 0)) {
        continue;
      }

      normalized.push({
        amount,
        content: String(tx.transaction_content || '').trim(),
        code: String(tx.payment_code || '').trim(),
        transactionCode: String(
          tx.reference_number || tx.transaction_id || ''
        ).trim(),
        accountNumber: String(tx.account_number || '').trim(),
        subAccount: String(tx.va || '').trim(),
        transactionDate: String(tx.transaction_date || '').trim(),
      });
    }
    return normalized;
  }

  return normalized;
}

/**
 * Đối chiếu các giao dịch tiền vào với đơn thuê chưa thanh toán trong MongoDB
 */
async function processIncomingTransactions(
  transactions,
  { source = 'SEPAY_SYNC', expectedAccountNo = '' } = {}
) {
  const processed = [];
  const expectedAcc = String(expectedAccountNo || '').trim();

  for (const tx of transactions || []) {
    if (!tx || !(tx.amount > 0)) continue;

    // Lọc đúng số tài khoản nhận tiền nếu có cấu hình và giao dịch có trả về STK
    if (expectedAcc && (tx.accountNumber || tx.subAccount)) {
      if (tx.accountNumber !== expectedAcc && tx.subAccount !== expectedAcc) {
        continue;
      }
    }

    const orderCode =
      extractOrderCodeFromText(tx.code) || extractOrderCodeFromText(tx.content);
    if (!orderCode) {
      continue;
    }

    const order = await RentalOrder.findOne({ orderCode, deleted: false });
    if (!order) {
      continue;
    }

    if (order.orderStatus === 'CANCELLED') {
      continue;
    }

    const primaryPayment = Array.isArray(order.payments)
      ? order.payments[0]
      : null;
    if (primaryPayment?.status === 'PAID') {
      continue;
    }

    const expectedAmount = Number(
      primaryPayment?.amount ?? order.pricing?.totalPayment ?? 0
    );
    if (tx.amount < expectedAmount) {
      console.warn(
        `[SePay] Giao dịch cho đơn ${order.orderCode} có số tiền ${tx.amount}đ nhỏ hơn mức cần thanh toán ${expectedAmount}đ. Không tự động xác nhận.`
      );
      continue;
    }

    const result = await markOrderPaymentPaid(order, {
      transactionCode: tx.transactionCode,
      source,
    });

    processed.push({
      orderCode: order.orderCode,
      alreadyPaid: result.alreadyPaid,
      transactionCode: tx.transactionCode,
    });
  }

  return processed;
}

/**
 * Chủ động kéo giao dịch mới nhất từ SePay REST API và đối chiếu đơn chờ thanh toán
 */
async function syncSepayTransactions({ force = false } = {}) {
  if (!isSepayApiConfigured()) {
    return { configured: false, synced: false, processed: [], error: null };
  }

  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  const cfg = getSepayConfig();
  const now = Date.now();
  const minWait = force ? cfg.forceMinIntervalMs : cfg.syncIntervalMs;
  if (now - lastSyncAt < minWait) {
    return {
      configured: true,
      synced: false,
      throttled: true,
      processed: [],
      error: lastSyncError,
    };
  }

  lastSyncAt = now;

  inFlightSyncPromise = (async () => {
    try {
      const urlObj = new URL(cfg.apiUrl);
      const isV2 = cfg.apiUrl.includes('/v2/transactions');

      if (isV2) {
        urlObj.searchParams.set('per_page', String(cfg.lookbackLimit));
        urlObj.searchParams.set('transfer_type', 'in');
      } else {
        if (cfg.accountNumber) {
          urlObj.searchParams.set('account_number', cfg.accountNumber);
        }
        urlObj.searchParams.set('limit', String(cfg.lookbackLimit));
      }

      const response = await fetch(urlObj.toString(), {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        let errorMsg = `Lỗi từ SePay API (HTTP ${response.status}).`;
        if (response.status === 401 || response.status === 403) {
          errorMsg = 'SEPAY_API_TOKEN không hợp lệ hoặc đã hết hạn.';
        } else if (response.status === 429) {
          errorMsg =
            'SePay đang giới hạn tần suất truy vấn, hệ thống sẽ tự thử lại sau vài giây.';
        }
        console.warn(`[SePay] ${errorMsg}`);
        lastSyncError = errorMsg;
        return {
          configured: true,
          synced: false,
          processed: [],
          error: errorMsg,
        };
      }

      const json = await response.json();
      const transactions = normalizeSepayTransactions(json);
      const processed = await processIncomingTransactions(transactions, {
        source: 'SEPAY_SYNC',
        expectedAccountNo: cfg.accountNumber,
      });

      lastSyncError = null;
      const newlyPaid = processed.filter((p) => !p.alreadyPaid);
      if (newlyPaid.length > 0) {
        console.log(
          `[SePay] Đã tự động xác nhận chuyển khoản cho ${newlyPaid.length} đơn:`,
          newlyPaid.map((p) => p.orderCode).join(', ')
        );
      }

      return {
        configured: true,
        synced: true,
        processed,
        error: null,
      };
    } catch (err) {
      const errorMsg =
        err?.name === 'TimeoutError'
          ? 'Kết nối tới SePay bị quá thời gian phản hồi.'
          : 'Không thể kết nối tới SePay để kiểm tra giao dịch.';
      console.warn(`[SePay] ${errorMsg}`, err?.message || '');
      lastSyncError = errorMsg;
      return {
        configured: true,
        synced: false,
        processed: [],
        error: errorMsg,
      };
    } finally {
      inFlightSyncPromise = null;
    }
  })();

  return inFlightSyncPromise;
}

/**
 * Khởi chạy bộ đồng bộ nền nhẹ nhàng: chỉ gọi SePay khi có đơn BANKING đang chờ thanh toán
 */
function startSepayBackgroundSync() {
  if (bgTimer) {
    return;
  }

  const cfg = getSepayConfig();
  if (isSepayApiConfigured()) {
    console.log(
      `[SePay] Tự động đồng bộ chuyển khoản đang bật (STK: ${
        cfg.accountNumber || 'tất cả'
      }, chu kỳ nền: ${Math.round(cfg.bgIntervalMs / 1000)}s).`
    );
  } else {
    console.log(
      '[SePay] Chưa cấu hình SEPAY_API_TOKEN trong .env — hệ thống nhận cập nhật qua Webhook hoặc Admin.'
    );
  }

  bgTimer = setInterval(async () => {
    try {
      if (!isSepayApiConfigured()) {
        return;
      }
      const hasPending = await RentalOrder.exists({
        deleted: false,
        orderStatus: { $nin: ['CANCELLED', 'COMPLETED'] },
        'payments.0.method': 'BANKING',
        'payments.0.status': 'PENDING',
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });
      if (!hasPending) {
        return;
      }
      await syncSepayTransactions({ force: false });
    } catch (err) {
      console.warn('[SePay] Lỗi chu kỳ đồng bộ nền:', err?.message || err);
    }
  }, cfg.bgIntervalMs);

  if (typeof bgTimer.unref === 'function') {
    bgTimer.unref();
  }
}

module.exports = {
  getSepayConfig,
  isSepayApiConfigured,
  normalizeSepayTransactions,
  processIncomingTransactions,
  syncSepayTransactions,
  startSepayBackgroundSync,
};

'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import '@/app/css/admin/orders/style.css';
import { formatCurrency, formatDate, formatDateTime } from '../orders/orderConstants';
import SlipModal from '@/app/(client)/components/SlipModal';

export default function AdminSlipsPage() {
  const [slips, setSlips] = useState([]);
  const [summary, setSummary] = useState({ ALL: 0, RENTAL: 0, RETURN: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSlip, setSelectedSlip] = useState(null);

  const fetchSlips = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await axios.get('http://localhost:5000/admin/slips');
      if (res.data.success) {
        setSlips(res.data.data || []);
        if (res.data.summary) setSummary(res.data.summary);
      } else {
        setErrorMessage(res.data.message || 'Không thể tải danh sách phiếu');
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Lỗi kết nối máy chủ (cổng 5000)');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSlips();
  }, []);

  const filteredSlips = slips.filter((s) => {
    const matchesTab = activeTab === 'ALL' || s.slipType === activeTab;
    const kw = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !kw ||
      (s.slipCode || '').toLowerCase().includes(kw) ||
      (s.orderCode || '').toLowerCase().includes(kw) ||
      (s.customerSnapshot?.fullName || '').toLowerCase().includes(kw) ||
      (s.customerSnapshot?.phone || '').toLowerCase().includes(kw);
    return matchesTab && matchesSearch;
  });

  return (
    <div className="order-page-container">
      <div className="order-header-card">
        <div className="order-header-title">
          <h2>Quản lý Phiếu Thuê &amp; Phiếu Trả</h2>
          <span>
            Hiển thị: <strong>{filteredSlips.length}</strong> / {slips.length} phiếu
          </span>
        </div>

        <div className="order-header-actions">
          <input
            type="text"
            className="order-search-input"
            placeholder="Tìm mã phiếu, mã đơn, tên khách, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button type="button" className="btn-order-refresh" onClick={fetchSlips}>
            Làm mới
          </button>
        </div>
      </div>

      <div className="order-tabs-bar">
        {[
          { key: 'ALL', label: 'Tất cả', count: summary.ALL },
          { key: 'RENTAL', label: 'Phiếu thuê', count: summary.RENTAL },
          { key: 'RETURN', label: 'Phiếu trả', count: summary.RETURN },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`order-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <span>{tab.label}</span>
            <span className="order-tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="order-state-box">Đang tải danh sách phiếu...</div>
      ) : errorMessage ? (
        <div className="order-state-box" style={{ color: '#b91c1c' }}>{errorMessage}</div>
      ) : filteredSlips.length === 0 ? (
        <div className="order-state-box">Chưa có phiếu thuê hoặc phiếu trả nào.</div>
      ) : (
        <div className="order-table-card">
          <table className="order-data-table">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Loại phiếu</th>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Thời gian thuê / trả</th>
                <th>Tài chính</th>
                <th>Trạng thái trả</th>
                <th style={{ width: '120px' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredSlips.map((slip) => {
                const isReturn = slip.slipType === 'RETURN';
                return (
                  <tr key={slip._id}>
                    <td>
                      <strong
                        style={{
                          color: isReturn ? '#15803d' : '#1d4ed8',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {slip.slipCode}
                      </strong>
                      <div className="order-sub-text">
                        {formatDateTime(slip.issuedAt || slip.createdAt)}
                      </div>
                    </td>
                    <td>
                      <span
                        className="order-status-pill"
                        style={{
                          backgroundColor: isReturn ? '#dcfce7' : '#dbeafe',
                          color: isReturn ? '#15803d' : '#1d4ed8',
                        }}
                      >
                        {isReturn ? 'Phiếu trả' : 'Phiếu thuê'}
                      </span>
                    </td>
                    <td>
                      <Link
                        href={`/admin/orders/detail/${slip.orderId}`}
                        className="order-code-link"
                        style={{ whiteSpace: 'nowrap' }}
                      >
                        {slip.orderCode}
                      </Link>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>
                        {slip.customerSnapshot?.fullName || '—'}
                      </div>
                      <div className="order-sub-text">
                        {slip.customerSnapshot?.phone || '—'}
                      </div>
                    </td>
                    <td>
                      <div style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(slip.rentalPeriod?.startDate)} → {formatDate(slip.rentalPeriod?.endDate)}
                      </div>
                      {isReturn && (
                        <div className="order-sub-text">
                          Trả thực tế: {formatDate(slip.rentalPeriod?.actualReturnDate)}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ whiteSpace: 'nowrap' }}>
                        Thuê: <strong>{formatCurrency(slip.pricing?.totalRental)}</strong>
                      </div>
                      {isReturn ? (
                        <div className="order-sub-text" style={{ color: '#15803d' }}>
                          Hoàn cọc: <strong>{formatCurrency(slip.pricing?.refundDeposit)}</strong>
                        </div>
                      ) : (
                        <div className="order-sub-text">
                          Cọc: {formatCurrency(slip.pricing?.totalDeposit)}
                        </div>
                      )}
                    </td>
                    <td>
                      {isReturn ? (
                        <span
                          className="order-status-pill"
                          style={{
                            backgroundColor: slip.isOnTime ? '#dcfce7' : '#fee2e2',
                            color: slip.isOnTime ? '#15803d' : '#b91c1c',
                          }}
                        >
                          {slip.isOnTime ? 'Đúng hạn' : 'Quá hạn'}
                        </span>
                      ) : (
                        <span className="order-sub-text">Đã lập khi thuê</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="order-btn order-btn-detail"
                        style={{ whiteSpace: 'nowrap' }}
                        onClick={() => setSelectedSlip(slip)}
                      >
                        Xem phiếu
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedSlip && (
        <SlipModal slip={selectedSlip} onClose={() => setSelectedSlip(null)} />
      )}
    </div>
  );
}

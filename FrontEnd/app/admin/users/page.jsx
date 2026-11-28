'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import '@/app/css/admin/users/style.css';

export default function UserListPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await axios.get('http://localhost:5000/admin/users');
      if (res.data.success) {
        setUsers(res.data.data || []);
      }
    } catch (err) {
      console.error('Lỗi lấy danh sách người dùng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleStatus = async (user) => {
    const nextStatus = user.status === 'active' ? 'inactive' : 'active';
    const actionLabel = nextStatus === 'inactive' ? 'khóa' : 'mở khóa';

    if (!window.confirm(`Bạn có chắc chắn muốn ${actionLabel} tài khoản "${user.fullName}" không?`)) {
      return;
    }

    try {
      const res = await axios.patch(
        `http://localhost:5000/admin/users/change-status/${user._id}`,
        { status: nextStatus }
      );
      if (res.data.success) {
        setUsers((prev) =>
          prev.map((item) =>
            item._id === user._id ? { ...item, status: nextStatus } : item
          )
        );
      } else {
        alert(res.data.message || 'Cập nhật trạng thái thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật trạng thái');
    }
  };

  const handleDelete = async (id, fullName) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa người dùng "${fullName}" không?`)) {
      return;
    }

    try {
      const res = await axios.patch(`http://localhost:5000/admin/users/delete/${id}`);
      if (res.data.success) {
        setUsers((prev) => prev.filter((item) => item._id !== id));
      } else {
        alert(res.data.message || 'Xóa người dùng thất bại');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi xóa người dùng');
    }
  };

  const filteredUsers = users.filter((u) => {
    const keyword = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !keyword ||
      (u.fullName || '').toLowerCase().includes(keyword) ||
      (u.email || '').toLowerCase().includes(keyword) ||
      (u.phone || '').toLowerCase().includes(keyword);

    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  const activeCount = users.filter((u) => u.status === 'active').length;
  const inactiveCount = users.filter((u) => u.status !== 'active').length;
  const adminCount = users.filter((u) => u.role === 'admin').length;

  return (
    <div className="user-page-container">
      {/* Header */}
      <div className="user-header-card">
        <div className="user-header-title">
          <h2>Quản lý Người Dùng</h2>
          <span>Hiển thị: <strong>{filteredUsers.length}</strong> / {users.length} tài khoản</span>
        </div>

        <div className="user-header-actions">
          <input
            type="text"
            className="user-search-input"
            placeholder="Tìm theo tên, email, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <select
            className="user-filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">Tất cả vai trò</option>
            <option value="client">Khách hàng</option>
            <option value="admin">Quản trị viên</option>
          </select>

          <select
            className="user-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="inactive">Đã khóa</option>
          </select>

          <Link href="/admin/users/create" className="btn-user-add">
            + Thêm người dùng
          </Link>
        </div>
      </div>

      {/* Thống kê tổng quan */}
      <div className="user-stats-grid">
        <div className="user-stat-card">
          <div className="user-stat-label">Tổng tài khoản</div>
          <div className="user-stat-value">{users.length}</div>
        </div>
        <div className="user-stat-card">
          <div className="user-stat-label">Đang hoạt động</div>
          <div className="user-stat-value green">{activeCount}</div>
        </div>
        <div className="user-stat-card">
          <div className="user-stat-label">Đang bị khóa</div>
          <div className="user-stat-value red">{inactiveCount}</div>
        </div>
        <div className="user-stat-card">
          <div className="user-stat-label">Quản trị viên</div>
          <div className="user-stat-value blue">{adminCount}</div>
        </div>
      </div>

      {/* Bảng danh sách */}
      {loading ? (
        <div className="user-state-box">Đang tải danh sách người dùng...</div>
      ) : filteredUsers.length === 0 ? (
        <div className="user-state-box">Không tìm thấy người dùng nào phù hợp.</div>
      ) : (
        <div className="user-table-card">
          <table className="user-data-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>STT</th>
                <th>Người dùng</th>
                <th>Số điện thoại</th>
                <th>Địa chỉ</th>
                <th>Vai trò</th>
                <th>Đơn thuê</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th style={{ width: '240px' }}>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user, index) => (
                <tr key={user._id}>
                  <td>{index + 1}</td>
                  <td>
                    <div className="user-name-cell">
                      <div className="user-avatar-badge">
                        {(user.fullName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="user-fullname">{user.fullName}</div>
                        <div className="user-email-sub">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{user.phone || '—'}</td>
                  <td style={{ maxWidth: '200px' }}>
                    {user.address || <span style={{ color: '#94a3b8' }}>Chưa cập nhật</span>}
                  </td>
                  <td>
                    <span className={`role-badge ${user.role === 'admin' ? 'admin' : 'client'}`}>
                      {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                    </span>
                  </td>
                  <td>
                    <strong>{user.orderCount || 0}</strong> đơn
                  </td>
                  <td>
                    <span className={`status-badge ${user.status === 'active' ? 'active' : 'inactive'}`}>
                      {user.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td>
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString('vi-VN')
                      : '—'}
                  </td>
                  <td>
                    <div className="user-actions-group">
                      <Link href={`/admin/users/detail/${user._id}`} className="user-btn user-btn-detail">
                        Chi tiết
                      </Link>
                      <Link href={`/admin/users/edit/${user._id}`} className="user-btn user-btn-edit">
                        Sửa
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(user)}
                        className={`user-btn ${
                          user.status === 'active' ? 'user-btn-lock' : 'user-btn-unlock'
                        }`}
                      >
                        {user.status === 'active' ? 'Khóa' : 'Mở khóa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(user._id, user.fullName)}
                        className="user-btn user-btn-delete"
                      >
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

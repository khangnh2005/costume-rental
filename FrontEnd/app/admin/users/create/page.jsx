'use client';
import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import '@/app/css/admin/users/style.css';

export default function UserCreatePage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    address: '',
    role: 'client',
    status: 'active',
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.fullName.trim()) {
      setErrorMessage('Họ và tên không được để trống');
      return;
    }
    if (!formData.email.trim()) {
      setErrorMessage('Email không được để trống');
      return;
    }
    if (!formData.phone.trim()) {
      setErrorMessage('Số điện thoại không được để trống');
      return;
    }
    if (!formData.password || formData.password.length < 6) {
      setErrorMessage('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post('http://localhost:5000/admin/users/create', formData);
      if (res.data.success) {
        router.push('/admin/users');
      } else {
        setErrorMessage(res.data.message || 'Tạo người dùng thất bại');
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Có lỗi xảy ra khi tạo người dùng');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="user-form-card">
      <div className="user-form-header">Thêm mới Người dùng</div>

      <form className="user-form-body" onSubmit={handleSubmit}>
        {errorMessage && <div className="user-form-error">{errorMessage}</div>}

        <div className="user-form-row">
          <div className="user-form-group">
            <label htmlFor="fullName">Họ và tên *</label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              className="user-form-control"
              placeholder="Nhập họ và tên"
              value={formData.fullName}
              onChange={handleChange}
              required
            />
          </div>

          <div className="user-form-group">
            <label htmlFor="phone">Số điện thoại *</label>
            <input
              id="phone"
              name="phone"
              type="text"
              className="user-form-control"
              placeholder="Nhập số điện thoại"
              value={formData.phone}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="user-form-row">
          <div className="user-form-group">
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              name="email"
              type="email"
              className="user-form-control"
              placeholder="example@gmail.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="user-form-group">
            <label htmlFor="password">Mật khẩu *</label>
            <input
              id="password"
              name="password"
              type="password"
              className="user-form-control"
              placeholder="Tối thiểu 6 ký tự"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="user-form-group">
          <label htmlFor="address">Địa chỉ</label>
          <input
            id="address"
            name="address"
            type="text"
            className="user-form-control"
            placeholder="Nhập địa chỉ liên hệ / giao đồ"
            value={formData.address}
            onChange={handleChange}
          />
        </div>

        <div className="user-form-row">
          <div className="user-form-group">
            <label htmlFor="role">Vai trò</label>
            <select
              id="role"
              name="role"
              className="user-form-control"
              value={formData.role}
              onChange={handleChange}
            >
              <option value="client">Khách hàng</option>
              <option value="admin">Quản trị viên</option>
            </select>
          </div>

          <div className="user-form-group">
            <label htmlFor="status">Trạng thái</label>
            <select
              id="status"
              name="status"
              className="user-form-control"
              value={formData.status}
              onChange={handleChange}
            >
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Đã khóa</option>
            </select>
          </div>
        </div>

        <div className="user-form-actions">
          <Link href="/admin/users" className="btn-form-secondary">
            Quay lại
          </Link>
          <button type="submit" className="btn-form-primary" disabled={submitting}>
            {submitting ? 'Đang lưu...' : 'Tạo người dùng'}
          </button>
        </div>
      </form>
    </div>
  );
}

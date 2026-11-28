'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import '@/app/css/admin/users/style.css';

export default function UserEditPage() {
  const params = useParams();
  const id = params?.id;
  const router = useRouter();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    role: 'client',
    status: 'active',
    password: '',
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!id) return;

    const fetchUser = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/admin/users/detail/${id}`);
        if (res.data.success && res.data.data) {
          const u = res.data.data;
          setFormData({
            fullName: u.fullName || '',
            email: u.email || '',
            phone: u.phone || '',
            address: u.address || '',
            role: u.role || 'client',
            status: u.status || 'active',
            password: '',
          });
        } else {
          setErrorMessage(res.data.message || 'Không tìm thấy người dùng');
        }
      } catch (err) {
        setErrorMessage(err.response?.data?.message || 'Lỗi khi tải thông tin người dùng');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [id]);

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
    if (!formData.phone.trim()) {
      setErrorMessage('Số điện thoại không được để trống');
      return;
    }
    if (formData.password.trim() && formData.password.trim().length < 6) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        role: formData.role,
        status: formData.status,
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }

      const res = await axios.patch(`http://localhost:5000/admin/users/edit/${id}`, payload);
      if (res.data.success) {
        router.push('/admin/users');
      } else {
        setErrorMessage(res.data.message || 'Cập nhật người dùng thất bại');
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật người dùng');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="user-state-box">Đang tải thông tin người dùng...</div>;
  }

  return (
    <div className="user-form-card">
      <div className="user-form-header">Chỉnh sửa thông tin Người dùng</div>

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
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="user-form-group">
            <label htmlFor="password">Đặt lại mật khẩu mới (bỏ trống nếu giữ nguyên)</label>
            <input
              id="password"
              name="password"
              type="password"
              className="user-form-control"
              placeholder="Nhập mật khẩu mới nếu muốn đổi"
              value={formData.password}
              onChange={handleChange}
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
            {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </div>
  );
}

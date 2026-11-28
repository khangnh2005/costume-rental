import '../css/admin/admin.css';
import AdminSidebar from './components/adminSidebar';

export default function AdminLayout({ children }) {
  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="admin-header-title">ADMIN</div>
        <div className="admin-header-actions">
          <span className="btn-badge-admin">Admin</span>
          <button type="button" className="btn-logout">Đăng xuất</button>
        </div>
      </header>

      {/* Body */}
      <div className="admin-body">
        <AdminSidebar />

        {/* Nội dung trang */}
        <main className="admin-main">
          {children}
        </main>
      </div>
    </div>
  );
}
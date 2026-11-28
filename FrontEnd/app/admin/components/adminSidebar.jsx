'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AdminSidebar() {
  const pathname = usePathname();

  const navItems = [
    { href: '/admin', label: 'Tổng quan', exact: true },
    { href: '/admin/categories', label: 'Quản lý danh mục' },
    { href: '/admin/costumes', label: 'Quản lý trang phục' },
    { href: '/admin/orders', label: 'Quản lý đơn hàng' },
    { href: '/admin/slips', label: 'Phiếu thuê & Phiếu trả' },
    { href: '/admin/users', label: 'Quản lý người dùng' },
  ];

  return (
    <aside className="admin-sidebar">
      <ul className="sidebar-menu">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`sidebar-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiGet, apiPost, apiPut } from '@/app/lib/api';

const AuthContext = createContext({
  user: null,
  token: null,
  loading: true,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  setUser: () => {},
  setAuthSession: () => {},
});

export { apiPost, apiGet, apiPut };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Đăng xuất: xóa storage và reset state
  const logout = useCallback(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('hk_user');
        localStorage.removeItem('hk_token');
        localStorage.removeItem('sand_user');
        localStorage.removeItem('sand_token');
      }
    } catch (e) {
      console.error('Lỗi khi xóa session:', e);
    }
    setUser(null);
    setToken(null);
  }, []);

  // Khởi tạo: kiểm tra token trong localStorage
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof window === 'undefined') return;

        const storedUser = localStorage.getItem('hk_user') || localStorage.getItem('sand_user');
        const storedToken = localStorage.getItem('hk_token') || localStorage.getItem('sand_token');

        if (storedToken && storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);
            setUser(parsedUser);
            setToken(storedToken);

            // Kiểm tra tính hợp lệ của token với Backend
            const res = await apiGet('/client/auth/user-info', {
              Authorization: `Bearer ${storedToken}`,
            });

            if (res && res.success && res.data) {
              const freshUser = {
                id: res.data._id || res.data.id,
                fullName: res.data.fullName,
                email: res.data.email,
                phone: res.data.phone,
                address: res.data.address || '',
                tokenUser: storedToken,
              };
              setUser(freshUser);
              localStorage.setItem('hk_user', JSON.stringify(freshUser));
            }
          } catch (validateErr) {
            // Nếu token hết hạn hoặc tài khoản bị khóa (401/403)
            if (validateErr.response?.status === 401 || validateErr.response?.status === 403) {
              console.warn('Phiên đăng nhập không hợp lệ, đăng xuất:', validateErr.message);
              logout();
            }
          }
        }
      } catch (err) {
        console.error('Lỗi khởi tạo Auth:', err);
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    // Đồng bộ giữa các tab trình duyệt
    const handleStorageChange = (e) => {
      if (e.key === 'hk_user' || e.key === 'hk_token' || e.key === 'sand_user' || e.key === 'sand_token') {
        const storedUser = localStorage.getItem('hk_user') || localStorage.getItem('sand_user');
        const storedToken = localStorage.getItem('hk_token') || localStorage.getItem('sand_token');
        if (storedUser && storedToken) {
          try {
            setUser(JSON.parse(storedUser));
            setToken(storedToken);
          } catch {
            setUser(null);
            setToken(null);
          }
        } else {
          setUser(null);
          setToken(null);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [logout]);

  // Đăng nhập
  const login = async (email, password) => {
    try {
      const res = await apiPost('/client/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });

      if (res && res.success && res.data) {
        const userData = {
          id: res.data.id || res.data._id,
          fullName: res.data.fullName,
          email: res.data.email,
          phone: res.data.phone,
          address: res.data.address || '',
          tokenUser: res.data.tokenUser,
        };

        if (typeof window !== 'undefined') {
          localStorage.setItem('hk_user', JSON.stringify(userData));
          localStorage.setItem('hk_token', res.data.tokenUser);
        }

        setUser(userData);
        setToken(res.data.tokenUser);

        return {
          success: true,
          message: res.message || 'Đăng nhập thành công!',
          user: userData,
        };
      }

      return {
        success: false,
        message: res.message || 'Đăng nhập không thành công',
      };
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
      return {
        success: false,
        message: msg,
      };
    }
  };

  // Đăng ký
  const register = async (formData) => {
    try {
      const res = await apiPost('/client/auth/register', formData);

      if (res && res.success && res.data) {
        return {
          success: true,
          message: res.message || 'Đăng ký tài khoản thành công!',
          data: res.data,
        };
      }

      return {
        success: false,
        message: res.message || 'Đăng ký không thành công',
      };
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Có lỗi xảy ra khi đăng ký tài khoản.';
      return {
        success: false,
        message: msg,
      };
    }
  };

  // Cập nhật thông tin cá nhân
  const updateProfile = async ({ fullName, phone, address }) => {
    try {
      if (!token) throw new Error('Vui lòng đăng nhập để thực hiện!');

      const res = await apiPut(
        '/client/auth/update-profile',
        { fullName, phone, address },
        { Authorization: `Bearer ${token}` }
      );

      if (res && res.success && res.data) {
        const updatedUser = {
          ...user,
          fullName: res.data.fullName,
          phone: res.data.phone,
          address: res.data.address || '',
        };

        if (typeof window !== 'undefined') {
          localStorage.setItem('hk_user', JSON.stringify(updatedUser));
        }

        setUser(updatedUser);

        return {
          success: true,
          message: res.message || 'Cập nhật thông tin thành công!',
          user: updatedUser,
        };
      }

      return {
        success: false,
        message: res.message || 'Cập nhật không thành công',
      };
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Có lỗi xảy ra khi cập nhật thông tin.';
      return {
        success: false,
        message: msg,
      };
    }
  };

  // Đổi mật khẩu
  const changePassword = async ({ currentPassword, newPassword, confirmPassword }) => {
    try {
      if (!token) throw new Error('Vui lòng đăng nhập để thực hiện!');

      const res = await apiPut(
        '/client/auth/change-password',
        { currentPassword, newPassword, confirmPassword },
        { Authorization: `Bearer ${token}` }
      );

      return {
        success: res.success,
        message: res.message || 'Đổi mật khẩu thành công!',
      };
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Có lỗi xảy ra khi đổi mật khẩu.';
      return {
        success: false,
        message: msg,
      };
    }
  };

  const setAuthSession = useCallback((data) => {
    if (!data || !data.tokenUser) return null;

    const userData = {
      id: data.id || data._id,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      address: data.address || '',
      tokenUser: data.tokenUser,
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem('hk_user', JSON.stringify(userData));
      localStorage.setItem('hk_token', data.tokenUser);
    }

    setUser(userData);
    setToken(data.tokenUser);
    return userData;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isLoggedIn: !!user,
        login,
        register,
        logout,
        setUser,
        setAuthSession,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

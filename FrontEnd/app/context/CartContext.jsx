'use client';
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useAuth } from './AuthContext';
import { apiGet, apiPost, apiPut, apiDelete } from '@/app/lib/api';

const GUEST_CART_KEY = 'hk_rental_cart';

const CartContext = createContext({
  cartItems: [],
  cartCount: 0,
  summary: {
    totalItems: 0,
    totalQuantity: 0,
    estimatedDailyRental: 0,
    estimatedDeposit: 0,
  },
  loading: false,
  isCartOpen: false,
  toast: null,
  openCart: () => {},
  closeCart: () => {},
  dismissToast: () => {},
  addToCart: async () => ({ success: false }),
  updateCartItem: async () => ({ success: false }),
  removeFromCart: async () => ({ success: false }),
  clearCart: async () => ({ success: false }),
  refreshCart: async () => {},
});

function computeSummary(items = []) {
  return items.reduce(
    (acc, item) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const daily = Number(item.dailyRentalPrice) || 0;
      const deposit = Number(item.depositPrice) || daily * 2;
      acc.totalItems += 1;
      acc.totalQuantity += qty;
      acc.estimatedDailyRental += daily * qty;
      acc.estimatedDeposit += deposit * qty;
      return acc;
    },
    {
      totalItems: 0,
      totalQuantity: 0,
      estimatedDailyRental: 0,
      estimatedDeposit: 0,
    }
  );
}

function readGuestCart() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Lỗi lưu giỏ thuê tạm:', e);
  }
}

export function CartProvider({ children }) {
  const { token, isLoggedIn, loading: authLoading } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!token) {
      const guestItems = readGuestCart();
      setCartItems(guestItems);
      return;
    }

    setLoading(true);
    try {
      const guestItems = readGuestCart();
      let res;
      if (guestItems.length > 0) {
        res = await apiPost(
          '/client/cart/sync',
          {
            items: guestItems.map((i) => ({
              costumeId: i.costumeId,
              size: i.size,
              sizeId: i.sizeId || '',
              quantity: i.quantity,
            })),
          },
          { Authorization: `Bearer ${token}` }
        );
        if (typeof window !== 'undefined') {
          localStorage.removeItem(GUEST_CART_KEY);
        }
      } else {
        res = await apiGet('/client/cart', {
          Authorization: `Bearer ${token}`,
        });
      }

      if (res && res.success && res.data) {
        setCartItems(res.data.items || []);
      }
    } catch (err) {
      console.error('Lỗi tải giỏ thuê:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (authLoading) return;
    refreshCart();
  }, [authLoading, isLoggedIn, token, refreshCart]);

  const addToCart = useCallback(
    async (costume, options = {}) => {
      if (!costume || !costume._id) {
        return { success: false, message: 'Thông tin trang phục không hợp lệ!' };
      }

      if (costume.status !== 'active' || Number(costume.quantity) <= 0) {
        const msg = `Trang phục "${costume.title}" hiện đang tạm hết hàng!`;
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      const hasExplicitSize = Boolean(
        (options.size && String(options.size).trim()) ||
          (options.sizeId && String(options.sizeId).trim())
      );

      // Khi bấm thêm nhanh (không chọn size cụ thể): kiểm tra trang phục đã có trong giỏ chưa
      if (!hasExplicitSize) {
        const currentCartList = token ? cartItems : readGuestCart();
        const existsInCart = currentCartList.some(
          (i) => String(i.costumeId) === String(costume._id)
        );
        if (existsInCart) {
          const msg = `Trang phục "${costume.title}" đã có trong giỏ hàng! Bấm "Xem giỏ" để chỉnh sửa size hoặc số lượng.`;
          showToast(msg, 'info');
          return { success: false, alreadyInCart: true, message: msg };
        }
      }

      const sizes = Array.isArray(costume.sizes) ? costume.sizes : [];
      let chosenSize = options.size || '';
      let chosenSizeId = options.sizeId || '';

      if (sizes.length > 0) {
        let matched = null;
        if (chosenSize || chosenSizeId) {
          matched = sizes.find(
            (s) =>
              (chosenSizeId && s.sizeId === chosenSizeId) ||
              (s.title || s.sizeId || '').toLowerCase() === chosenSize.toLowerCase()
          );
        } else {
          matched = sizes.find((s) => Number(s.quantity) > 0) || sizes[0];
        }

        if (!matched || Number(matched.quantity) <= 0) {
          const msg = `Size "${chosenSize || ''}" của "${costume.title}" hiện đã hết!`;
          showToast(msg, 'error');
          return { success: false, message: msg };
        }
        chosenSize = matched.title || matched.sizeId;
        chosenSizeId = matched.sizeId || '';
      } else {
        chosenSize = chosenSize || 'FreeSize';
        chosenSizeId = '';
      }

      const addQty = Math.max(1, parseInt(options.quantity, 10) || 1);

      if (token) {
        try {
          const res = await apiPost(
            '/client/cart/items',
            {
              costumeId: costume._id,
              size: chosenSize,
              sizeId: chosenSizeId,
              quantity: addQty,
              checkCostumeInCart: !hasExplicitSize,
            },
            { Authorization: `Bearer ${token}` }
          );

          if (res && res.success && res.data) {
            setCartItems(res.data.items || []);
            showToast(res.message || `Đã thêm "${costume.title}" vào giỏ thuê!`);
            if (options.openDrawer) setIsCartOpen(true);
            return { success: true, message: res.message };
          }

          if (res && res.alreadyInCart) {
            if (res.data?.items) {
              setCartItems(res.data.items);
            }
            showToast(res.message, 'info');
            return { success: false, alreadyInCart: true, message: res.message };
          }

          const msg = res?.message || 'Không thể thêm vào giỏ thuê.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        } catch (err) {
          const msg =
            err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        }
      }

      // Chế độ khách chưa đăng nhập: lưu localStorage
      const current = readGuestCart();
      const idx = current.findIndex(
        (i) =>
          i.costumeId === costume._id &&
          (i.size || '').toLowerCase() === chosenSize.toLowerCase()
      );

      const maxSizeQty =
        sizes.length > 0
          ? Number(
              sizes.find(
                (s) => (s.title || s.sizeId || '').toLowerCase() === chosenSize.toLowerCase()
              )?.quantity || 0
            )
          : Number(costume.quantity) || 0;

      const otherSizesQty = current
        .filter((i, iIdx) => iIdx !== idx && i.costumeId === costume._id)
        .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

      const newQty = (idx >= 0 ? current[idx].quantity : 0) + addQty;
      if (newQty > maxSizeQty || newQty + otherSizesQty > Number(costume.quantity)) {
        if (idx >= 0) {
          const msg = `Trang phục "${costume.title}" (Size ${chosenSize}) đã có ${current[idx].quantity} bộ trong giỏ hàng. Vui lòng bấm vào giỏ để chỉnh sửa size hoặc số lượng!`;
          showToast(msg, 'info');
          return { success: false, alreadyInCart: true, message: msg };
        }
        const msg = `Số lượng vượt quá tồn kho hiện có của "${costume.title}" (Size ${chosenSize})!`;
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      const dailyRentalPrice = Number(costume.dailyRentalPrice) || 0;
      const depositPrice = Number(costume.depositPrice) || dailyRentalPrice * 2;

      const updated = [...current];
      if (idx >= 0) {
        updated[idx] = {
          ...updated[idx],
          quantity: newQty,
          availableQuantity: Math.min(Number(costume.quantity), maxSizeQty),
          totalStock: Number(costume.quantity),
        };
      } else {
        updated.push({
          costumeId: costume._id,
          slug: costume.slug || costume._id,
          title: costume.title,
          image: costume.images && costume.images[0] ? costume.images[0] : '',
          color: costume.color || '',
          size: chosenSize,
          sizeId: chosenSizeId,
          sizes,
          quantity: addQty,
          availableQuantity: Math.min(Number(costume.quantity), maxSizeQty),
          totalStock: Number(costume.quantity),
          status: costume.status,
          isAvailable: true,
          dailyRentalPrice,
          depositPrice,
        });
      }

      writeGuestCart(updated);
      setCartItems(updated);
      const msg = `Đã thêm "${costume.title}" (Size ${chosenSize}) vào giỏ thuê!`;
      showToast(msg);
      if (options.openDrawer) setIsCartOpen(true);
      return { success: true, message: msg };
    },
    [token, cartItems, showToast]
  );

  const updateCartItem = useCallback(
    async (costumeId, oldSize, updates = {}) => {
      const nextSize = updates.size || oldSize;
      const nextQty = updates.quantity;

      if (token) {
        try {
          const res = await apiPut(
            '/client/cart/items',
            {
              costumeId,
              oldSize,
              size: nextSize,
              sizeId: updates.sizeId || '',
              quantity: nextQty,
            },
            { Authorization: `Bearer ${token}` }
          );
          if (res && res.success && res.data) {
            setCartItems(res.data.items || []);
            return { success: true };
          }
          const msg = res?.message || 'Không thể cập nhật giỏ thuê.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        } catch (err) {
          const msg =
            err.response?.data?.message || err.message || 'Lỗi cập nhật giỏ thuê.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        }
      }

      const current = readGuestCart();
      const targetIdx = current.findIndex(
        (i) =>
          i.costumeId === costumeId &&
          (i.size || '').toLowerCase() === (oldSize || '').toLowerCase()
      );
      if (targetIdx === -1) return { success: false };

      if (typeof nextQty === 'number' && nextQty <= 0) {
        const filtered = current.filter((_, idx) => idx !== targetIdx);
        writeGuestCart(filtered);
        setCartItems(filtered);
        return { success: true };
      }

      const updated = [...current];
      const item = updated[targetIdx];
      const finalQty = typeof nextQty === 'number' ? Math.max(1, nextQty) : item.quantity;

      // Kiểm tra tồn kho size mới nếu có danh sách sizes
      let maxSizeQty = item.availableQuantity || 99;
      if (Array.isArray(item.sizes) && item.sizes.length > 0) {
        const matchedSize = item.sizes.find(
          (s) => (s.title || s.sizeId || '').toLowerCase() === nextSize.toLowerCase()
        );
        if (matchedSize) {
          maxSizeQty = Number(matchedSize.quantity) || 0;
        }
      }

      const otherSizesQty = updated
        .filter((i, idx) => idx !== targetIdx && i.costumeId === costumeId && (i.size || '').toLowerCase() !== nextSize.toLowerCase())
        .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

      const duplicateIdx = updated.findIndex(
        (i, idx) =>
          idx !== targetIdx &&
          i.costumeId === costumeId &&
          (i.size || '').toLowerCase() === nextSize.toLowerCase()
      );

      const combinedQty =
        duplicateIdx >= 0 ? finalQty + updated[duplicateIdx].quantity : finalQty;

      if (
        combinedQty > maxSizeQty ||
        (item.totalStock && combinedQty + otherSizesQty > item.totalStock)
      ) {
        const msg = `Số lượng vượt quá tồn kho còn lại (${maxSizeQty} bộ)!`;
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      if (duplicateIdx >= 0) {
        updated[duplicateIdx] = {
          ...updated[duplicateIdx],
          quantity: combinedQty,
          availableQuantity: maxSizeQty,
        };
        updated.splice(targetIdx, 1);
      } else {
        updated[targetIdx] = {
          ...item,
          size: nextSize,
          sizeId: updates.sizeId ?? item.sizeId,
          quantity: finalQty,
          availableQuantity: maxSizeQty,
        };
      }

      writeGuestCart(updated);
      setCartItems(updated);
      return { success: true };
    },
    [token, showToast]
  );

  const removeFromCart = useCallback(
    async (costumeId, size) => {
      if (token) {
        try {
          const query = `costumeId=${encodeURIComponent(costumeId)}&size=${encodeURIComponent(size || '')}`;
          const res = await apiDelete(`/client/cart/items?${query}`, {
            Authorization: `Bearer ${token}`,
          });
          if (res && res.success && res.data) {
            setCartItems(res.data.items || []);
            return { success: true };
          }
          return { success: false };
        } catch (err) {
          const msg = err.response?.data?.message || err.message || 'Lỗi xóa sản phẩm.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        }
      }

      const current = readGuestCart();
      const filtered = current.filter(
        (i) =>
          !(
            i.costumeId === costumeId &&
            (!size || (i.size || '').toLowerCase() === size.toLowerCase())
          )
      );
      writeGuestCart(filtered);
      setCartItems(filtered);
      return { success: true };
    },
    [token, showToast]
  );

  const clearCart = useCallback(async () => {
    if (token) {
      try {
        const res = await apiDelete('/client/cart', {
          Authorization: `Bearer ${token}`,
        });
        if (res && res.success) {
          setCartItems([]);
          return { success: true };
        }
      } catch (err) {
        console.error('Lỗi xóa giỏ thuê:', err);
        return { success: false };
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(GUEST_CART_KEY);
    }
    setCartItems([]);
    return { success: true };
  }, [token]);

  const summary = useMemo(() => computeSummary(cartItems), [cartItems]);
  const cartCount = summary.totalQuantity;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        summary,
        loading,
        isCartOpen,
        toast,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        dismissToast,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);

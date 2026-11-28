const RentalCart = require('../../models/client/cart.model');
const Costume = require('../../models/admin/costume.model');
const {
  getSizeMap,
  populateCostumeSizes,
  resolveCostumeSizeEntry,
} = require('../../helpers/sizeHelper');

/**
 * Xây dựng dữ liệu giỏ thuê đầy đủ kèm thông tin trang phục và tồn kho thời gian thực
 */
async function buildCartResponse(cartDoc) {
  if (!cartDoc || !Array.isArray(cartDoc.items) || cartDoc.items.length === 0) {
    return {
      items: [],
      summary: {
        totalItems: 0,
        totalQuantity: 0,
        estimatedDailyRental: 0,
        estimatedDeposit: 0,
      },
    };
  }

  const costumeIds = [
    ...new Set(cartDoc.items.map((i) => i.costumeId?.toString()).filter(Boolean)),
  ];

  const [costumes, sizeMap] = await Promise.all([
    Costume.find({ _id: { $in: costumeIds }, deleted: false }).lean(),
    getSizeMap(),
  ]);

  const costumeMap = {};
  costumes.forEach((c) => {
    costumeMap[c._id.toString()] = c;
  });

  const validItems = [];
  let shouldCleanCart = false;

  for (const rawItem of cartDoc.items) {
    const cId = rawItem.costumeId?.toString();
    const costume = costumeMap[cId];
    if (!costume) {
      shouldCleanCart = true;
      continue;
    }

    const populatedSizes = populateCostumeSizes(costume.sizes, sizeMap);
    const resolved = resolveCostumeSizeEntry(
      costume,
      rawItem.size,
      rawItem.sizeId,
      sizeMap
    );

    const maxSizeStock = resolved.hasSizes
      ? resolved.targetSize
        ? Number(resolved.targetSize.quantity) || 0
        : 0
      : Number(costume.quantity) || 0;

    const availableQuantity = Math.min(
      Number(costume.quantity) || 0,
      maxSizeStock
    );
    const isAvailable = costume.status === 'active' && availableQuantity > 0;
    const dailyRentalPrice = Number(costume.dailyRentalPrice) || 0;
    const depositPrice = Number(costume.depositPrice) || dailyRentalPrice * 2;
    const quantity = Math.max(1, Number(rawItem.quantity) || 1);

    validItems.push({
      costumeId: cId,
      slug: costume.slug || cId,
      title: costume.title,
      image: costume.images && costume.images.length > 0 ? costume.images[0] : '',
      color: costume.color || '',
      size: resolved.sizeTitle,
      sizeId: resolved.sizeId,
      sizes: populatedSizes,
      quantity,
      availableQuantity,
      totalStock: Number(costume.quantity) || 0,
      status: costume.status,
      isAvailable,
      dailyRentalPrice,
      depositPrice,
      subtotalDailyRental: dailyRentalPrice * quantity,
      subtotalDeposit: depositPrice * quantity,
      addedAt: rawItem.addedAt,
    });
  }

  // Tự động dọn dẹp các trang phục đã bị xóa khỏi hệ thống
  if (shouldCleanCart) {
    cartDoc.items = cartDoc.items.filter((i) => costumeMap[i.costumeId?.toString()]);
    await cartDoc.save();
  }

  const summary = validItems.reduce(
    (acc, item) => {
      acc.totalItems += 1;
      acc.totalQuantity += item.quantity;
      acc.estimatedDailyRental += item.subtotalDailyRental;
      acc.estimatedDeposit += item.subtotalDeposit;
      return acc;
    },
    {
      totalItems: 0,
      totalQuantity: 0,
      estimatedDailyRental: 0,
      estimatedDeposit: 0,
    }
  );

  return {
    items: validItems,
    summary,
  };
}

/**
 * Kiểm tra tồn kho hợp lệ cho toàn bộ danh sách item trong giỏ (bao gồm nhiều size của cùng trang phục)
 */
async function validateCartStock(items, targetCostumeId) {
  const costume = await Costume.findOne({
    _id: targetCostumeId,
    deleted: false,
  }).lean();

  if (!costume) {
    return { ok: false, status: 404, message: 'Trang phục không tồn tại hoặc đã bị xóa!' };
  }

  if (costume.status === 'out_of_stock' || Number(costume.quantity) <= 0) {
    return {
      ok: false,
      status: 400,
      message: `Trang phục "${costume.title}" hiện đã hết hàng!`,
    };
  }

  if (costume.status !== 'active') {
    return {
      ok: false,
      status: 400,
      message: `Trang phục "${costume.title}" hiện đang tạm ngừng cho thuê!`,
    };
  }

  const sizeMap = await getSizeMap();
  const sameCostumeItems = items.filter(
    (i) => i.costumeId.toString() === targetCostumeId.toString()
  );

  const totalRequested = sameCostumeItems.reduce(
    (sum, i) => sum + (Number(i.quantity) || 0),
    0
  );

  if (totalRequested > costume.quantity) {
    return {
      ok: false,
      status: 400,
      message: `Trang phục "${costume.title}" chỉ còn tổng cộng ${costume.quantity} bộ trong kho!`,
    };
  }

  for (const item of sameCostumeItems) {
    const resolved = resolveCostumeSizeEntry(costume, item.size, item.sizeId, sizeMap);
    if (resolved.hasSizes && !resolved.targetSize) {
      return {
        ok: false,
        status: 400,
        message: `Size "${item.size}" không tồn tại trên trang phục "${costume.title}"!`,
      };
    }
    const maxSizeQty = resolved.hasSizes
      ? Number(resolved.targetSize.quantity) || 0
      : Number(costume.quantity) || 0;

    if (item.quantity > maxSizeQty) {
      return {
        ok: false,
        status: 400,
        message: `Trang phục "${costume.title}" size ${resolved.sizeTitle} chỉ còn ${maxSizeQty} bộ!`,
      };
    }
  }

  return { ok: true, costume, sizeMap };
}

// [GET] /client/cart
module.exports.getCart = async (req, res) => {
  try {
    const userId = req.user._id;
    let cart = await RentalCart.findOne({ userId });

    if (!cart) {
      cart = await RentalCart.create({ userId, items: [] });
    }

    const data = await buildCartResponse(cart);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Lỗi lấy giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi tải giỏ thuê: ' + error.message,
    });
  }
};

// [POST] /client/cart/items
module.exports.addToCart = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      costumeId,
      size = '',
      sizeId = '',
      quantity = 1,
      checkCostumeInCart = false,
    } = req.body;

    if (!costumeId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin trang phục cần thêm!',
      });
    }

    const addQty = Math.max(1, parseInt(quantity, 10) || 1);
    const costume = await Costume.findOne({ _id: costumeId, deleted: false }).lean();

    if (!costume) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy trang phục!',
      });
    }

    let cart = await RentalCart.findOne({ userId });
    if (!cart) {
      cart = new RentalCart({ userId, items: [] });
    }

    const hasExplicitSize = Boolean(
      (size && size.toString().trim()) || (sizeId && sizeId.toString().trim())
    );
    const existingAnyCostume = cart.items.find(
      (i) => i.costumeId.toString() === costumeId.toString()
    );

    // Nếu thêm nhanh từ danh sách (không chọn size cụ thể) và trang phục đã có trong giỏ
    if ((checkCostumeInCart || !hasExplicitSize) && existingAnyCostume) {
      const data = await buildCartResponse(cart);
      return res.status(200).json({
        success: false,
        alreadyInCart: true,
        message: `Trang phục "${costume.title}" đã có trong giỏ hàng! Bấm vào giỏ để chỉnh sửa size hoặc số lượng.`,
        data,
      });
    }

    const sizeMap = await getSizeMap();
    const resolved = resolveCostumeSizeEntry(costume, size, sizeId, sizeMap);

    const existingIndex = cart.items.findIndex(
      (i) =>
        i.costumeId.toString() === costumeId.toString() &&
        i.size.toLowerCase() === resolved.sizeTitle.toLowerCase()
    );

    const nextItems = cart.items.map((i) => ({ ...i.toObject() }));
    if (existingIndex >= 0) {
      nextItems[existingIndex].quantity += addQty;
      nextItems[existingIndex].sizeId = resolved.sizeId;
      nextItems[existingIndex].size = resolved.sizeTitle;
    } else {
      nextItems.push({
        costumeId,
        size: resolved.sizeTitle,
        sizeId: resolved.sizeId,
        quantity: addQty,
        addedAt: new Date(),
      });
    }

    const validation = await validateCartStock(nextItems, costumeId);
    if (!validation.ok) {
      if (existingIndex >= 0) {
        const currentQty = cart.items[existingIndex].quantity;
        const data = await buildCartResponse(cart);
        return res.status(200).json({
          success: false,
          alreadyInCart: true,
          message: `Trang phục "${costume.title}" (Size ${resolved.sizeTitle}) đã có ${currentQty} bộ trong giỏ hàng. Vui lòng bấm vào giỏ để chỉnh sửa size hoặc số lượng!`,
          data,
        });
      }
      return res.status(validation.status).json({
        success: false,
        message: validation.message,
      });
    }

    cart.items = nextItems;
    await cart.save();

    const data = await buildCartResponse(cart);
    res.status(200).json({
      success: true,
      message: `Đã thêm "${costume.title}" (Size ${resolved.sizeTitle}) vào giỏ thuê!`,
      data,
    });
  } catch (error) {
    console.error('Lỗi thêm vào giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi thêm vào giỏ thuê: ' + error.message,
    });
  }
};

// [PUT] /client/cart/items
module.exports.updateCartItem = async (req, res) => {
  try {
    const userId = req.user._id;
    const { costumeId, size, oldSize, sizeId = '', quantity } = req.body;

    if (!costumeId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin trang phục!',
      });
    }

    const cart = await RentalCart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy giỏ thuê!',
      });
    }

    const matchSize = (oldSize || size || 'FreeSize').toString().toLowerCase();
    const targetIdx = cart.items.findIndex(
      (i) =>
        i.costumeId.toString() === costumeId.toString() &&
        i.size.toLowerCase() === matchSize
    );

    if (targetIdx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Sản phẩm này không có trong giỏ thuê!',
      });
    }

    const parsedQty = parseInt(quantity, 10);
    if (!isNaN(parsedQty) && parsedQty <= 0) {
      cart.items.splice(targetIdx, 1);
      await cart.save();
      const data = await buildCartResponse(cart);
      return res.status(200).json({
        success: true,
        message: 'Đã xóa trang phục khỏi giỏ thuê.',
        data,
      });
    }

    const costume = await Costume.findOne({ _id: costumeId, deleted: false }).lean();
    if (!costume) {
      return res.status(404).json({
        success: false,
        message: 'Trang phục không còn tồn tại!',
      });
    }

    const sizeMap = await getSizeMap();
    const desiredSize = size || cart.items[targetIdx].size;
    const resolved = resolveCostumeSizeEntry(costume, desiredSize, sizeId, sizeMap);

    const nextItems = cart.items.map((i) => ({ ...i.toObject() }));
    const nextQty = !isNaN(parsedQty) ? Math.max(1, parsedQty) : nextItems[targetIdx].quantity;

    // Nếu đổi sang size đã tồn tại trong giỏ thì gộp lại
    const duplicateIdx = nextItems.findIndex(
      (i, idx) =>
        idx !== targetIdx &&
        i.costumeId.toString() === costumeId.toString() &&
        i.size.toLowerCase() === resolved.sizeTitle.toLowerCase()
    );

    if (duplicateIdx >= 0) {
      nextItems[duplicateIdx].quantity += nextQty;
      nextItems[duplicateIdx].sizeId = resolved.sizeId;
      nextItems.splice(targetIdx, 1);
    } else {
      nextItems[targetIdx].size = resolved.sizeTitle;
      nextItems[targetIdx].sizeId = resolved.sizeId;
      nextItems[targetIdx].quantity = nextQty;
    }

    const validation = await validateCartStock(nextItems, costumeId);
    if (!validation.ok) {
      return res.status(validation.status).json({
        success: false,
        message: validation.message,
      });
    }

    cart.items = nextItems;
    await cart.save();

    const data = await buildCartResponse(cart);
    res.status(200).json({
      success: true,
      message: 'Đã cập nhật giỏ thuê!',
      data,
    });
  } catch (error) {
    console.error('Lỗi cập nhật giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi cập nhật giỏ thuê: ' + error.message,
    });
  }
};

// [DELETE] /client/cart/items
module.exports.removeFromCart = async (req, res) => {
  try {
    const userId = req.user._id;
    const costumeId = req.query.costumeId || req.body?.costumeId;
    const size = req.query.size || req.body?.size;

    if (!costumeId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu mã trang phục cần xóa!',
      });
    }

    const cart = await RentalCart.findOne({ userId });
    if (!cart) {
      return res.status(200).json({
        success: true,
        data: {
          items: [],
          summary: {
            totalItems: 0,
            totalQuantity: 0,
            estimatedDailyRental: 0,
            estimatedDeposit: 0,
          },
        },
      });
    }

    const targetSize = size ? size.toString().toLowerCase() : null;
    cart.items = cart.items.filter((i) => {
      if (i.costumeId.toString() !== costumeId.toString()) return true;
      if (!targetSize) return false;
      return i.size.toLowerCase() !== targetSize;
    });

    await cart.save();
    const data = await buildCartResponse(cart);

    res.status(200).json({
      success: true,
      message: 'Đã xóa trang phục khỏi giỏ thuê!',
      data,
    });
  } catch (error) {
    console.error('Lỗi xóa khỏi giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi xóa khỏi giỏ thuê: ' + error.message,
    });
  }
};

// [DELETE] /client/cart
module.exports.clearCart = async (req, res) => {
  try {
    const userId = req.user._id;
    const cart = await RentalCart.findOne({ userId });

    if (cart) {
      cart.items = [];
      await cart.save();
    }

    res.status(200).json({
      success: true,
      message: 'Đã làm trống giỏ thuê!',
      data: {
        items: [],
        summary: {
          totalItems: 0,
          totalQuantity: 0,
          estimatedDailyRental: 0,
          estimatedDeposit: 0,
        },
      },
    });
  } catch (error) {
    console.error('Lỗi làm trống giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi làm trống giỏ thuê: ' + error.message,
    });
  }
};

// [POST] /client/cart/sync
module.exports.syncCart = async (req, res) => {
  try {
    const userId = req.user._id;
    const guestItems = Array.isArray(req.body?.items) ? req.body.items : [];

    let cart = await RentalCart.findOne({ userId });
    if (!cart) {
      cart = new RentalCart({ userId, items: [] });
    }

    if (guestItems.length > 0) {
      const sizeMap = await getSizeMap();
      const costumeIds = [
        ...new Set(guestItems.map((i) => i.costumeId).filter(Boolean)),
      ];
      const costumes = await Costume.find({
        _id: { $in: costumeIds },
        deleted: false,
        status: 'active',
      }).lean();

      const costumeMap = {};
      costumes.forEach((c) => {
        costumeMap[c._id.toString()] = c;
      });

      const nextItems = cart.items.map((i) => ({ ...i.toObject() }));

      for (const gItem of guestItems) {
        const costume = costumeMap[gItem.costumeId?.toString()];
        if (!costume || costume.quantity <= 0) continue;

        const resolved = resolveCostumeSizeEntry(
          costume,
          gItem.size,
          gItem.sizeId,
          sizeMap
        );
        const maxSizeQty = resolved.hasSizes
          ? resolved.targetSize
            ? Number(resolved.targetSize.quantity) || 0
            : 0
          : Number(costume.quantity) || 0;

        if (maxSizeQty <= 0) continue;

        const existingIdx = nextItems.findIndex(
          (i) =>
            i.costumeId.toString() === costume._id.toString() &&
            i.size.toLowerCase() === resolved.sizeTitle.toLowerCase()
        );

        const addQty = Math.max(1, parseInt(gItem.quantity, 10) || 1);
        const otherSizesQty = nextItems
          .filter(
            (i, idx) =>
              idx !== existingIdx &&
              i.costumeId.toString() === costume._id.toString()
          )
          .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

        const maxAllowedForThisEntry = Math.max(
          0,
          Math.min(maxSizeQty, costume.quantity - otherSizesQty)
        );
        if (maxAllowedForThisEntry <= 0) continue;

        if (existingIdx >= 0) {
          nextItems[existingIdx].quantity = Math.min(
            maxAllowedForThisEntry,
            nextItems[existingIdx].quantity + addQty
          );
          nextItems[existingIdx].sizeId = resolved.sizeId;
        } else {
          nextItems.push({
            costumeId: costume._id,
            size: resolved.sizeTitle,
            sizeId: resolved.sizeId,
            quantity: Math.min(maxAllowedForThisEntry, addQty),
            addedAt: new Date(),
          });
        }
      }

      cart.items = nextItems;
      await cart.save();
    }

    const data = await buildCartResponse(cart);
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Lỗi đồng bộ giỏ thuê:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi đồng bộ giỏ thuê: ' + error.message,
    });
  }
};

const Costume = require('../models/admin/costume.model');
const { getSizeMap, resolveCostumeSizeEntry } = require('./sizeHelper');

/**
 * Hoàn lại tồn kho cho 1 danh sách item (dùng khi hoàn tất đơn sau kiểm tra, hủy đơn, xóa đơn hoặc rollback).
 * Sử dụng $inc nguyên tử để tránh ghi đè khi có nhiều request đồng thời.
 */
async function restoreOrderStock(items = []) {
  if (!Array.isArray(items) || items.length === 0) return;

  const sizeMap = await getSizeMap();

  for (const item of items) {
    if (!item?.costumeId) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);

    const costume = await Costume.findById(item.costumeId).lean();
    if (!costume) continue;

    const resolved = resolveCostumeSizeEntry(
      costume,
      item.size,
      item.sizeId,
      sizeMap
    );

    let updated = null;
    if (resolved.hasSizes && resolved.targetSize && resolved.sizeId) {
      updated = await Costume.findOneAndUpdate(
        {
          _id: item.costumeId,
          'sizes.sizeId': resolved.sizeId,
        },
        {
          $inc: {
            quantity: qty,
            'sizes.$.quantity': qty,
          },
        },
        { new: true }
      );
    }

    if (!updated) {
      updated = await Costume.findOneAndUpdate(
        { _id: item.costumeId },
        { $inc: { quantity: qty } },
        { new: true }
      );
    }

    // Nếu trang phục trước đó hết hàng và nay đã có lại tồn kho (> 0), tự động mở lại trạng thái active
    if (updated && Number(updated.quantity) > 0 && updated.status === 'out_of_stock') {
      await Costume.updateOne(
        { _id: updated._id, quantity: { $gt: 0 }, status: 'out_of_stock' },
        { $set: { status: 'active' } }
      );
    }
  }
}

/**
 * Trừ tồn kho nguyên tử (atomic) cho từng item trong đơn hàng.
 * Ngăn chặn xung đột khi 2 người cùng đặt 1 mẫu cuối cùng tại cùng thời điểm.
 * Nếu bất kỳ item nào không đủ tồn kho, toàn bộ item đã trừ trước đó sẽ được rollback.
 */
async function deductOrderStockAtomic(items = [], costumeDocMap = {}, sizeMap = {}) {
  const deductedItems = [];

  try {
    for (const item of items) {
      const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      const costume = costumeDocMap[item.costumeId?.toString()];

      if (!costume) {
        return {
          ok: false,
          status: 404,
          message: `Trang phục "${item.title || item.costumeId}" không tồn tại hoặc đã bị xóa!`,
        };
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

      const resolved = resolveCostumeSizeEntry(costume, item.size, item.sizeId, sizeMap);

      if (resolved.hasSizes && !resolved.targetSize) {
        return {
          ok: false,
          status: 400,
          message: `Trang phục "${costume.title}" không có size "${item.size}"!`,
        };
      }

      // Thực hiện trừ kho nguyên tử kèm điều kiện kiểm tra tồn kho >= quantity ngay trong MongoDB
      let updatedCostume = null;
      if (resolved.hasSizes) {
        updatedCostume = await Costume.findOneAndUpdate(
          {
            _id: costume._id,
            deleted: false,
            status: 'active',
            quantity: { $gte: quantity },
            sizes: {
              $elemMatch: {
                sizeId: resolved.sizeId,
                quantity: { $gte: quantity },
              },
            },
          },
          {
            $inc: {
              quantity: -quantity,
              'sizes.$.quantity': -quantity,
            },
          },
          { new: true }
        );
      } else {
        updatedCostume = await Costume.findOneAndUpdate(
          {
            _id: costume._id,
            deleted: false,
            status: 'active',
            quantity: { $gte: quantity },
          },
          {
            $inc: { quantity: -quantity },
          },
          { new: true }
        );
      }

      if (!updatedCostume) {
        // Đọc lại trạng thái mới nhất để báo lỗi chính xác cho người dùng
        const latest = await Costume.findById(costume._id).lean();
        const latestResolved = latest
          ? resolveCostumeSizeEntry(latest, item.size, item.sizeId, sizeMap)
          : null;
        const remainingQty = latest
          ? resolved.hasSizes && latestResolved?.targetSize
            ? Number(latestResolved.targetSize.quantity) || 0
            : Number(latest.quantity) || 0
          : 0;

        await restoreOrderStock(deductedItems);

        return {
          ok: false,
          status: 409,
          message:
            remainingQty <= 0
              ? `Trang phục "${costume.title}"${resolved.hasSizes ? ` (Size ${resolved.sizeTitle})` : ''} vừa hết hàng, không thể đặt thuê!`
              : `Trang phục "${costume.title}"${resolved.hasSizes ? ` (Size ${resolved.sizeTitle})` : ''} chỉ còn ${remainingQty} bộ trong kho, không đủ số lượng yêu cầu (${quantity})!`,
        };
      }

      deductedItems.push({
        costumeId: costume._id,
        size: resolved.sizeTitle,
        sizeId: resolved.sizeId,
        quantity,
        resolved,
        costume,
      });

      // Nếu tổng số lượng về 0 thì đánh dấu hết hàng
      if (Number(updatedCostume.quantity) <= 0 && updatedCostume.status === 'active') {
        await Costume.updateOne(
          { _id: updatedCostume._id, quantity: { $lte: 0 }, status: 'active' },
          { $set: { status: 'out_of_stock' } }
        );
      }
    }

    return { ok: true, deductedItems };
  } catch (err) {
    await restoreOrderStock(deductedItems).catch(() => {});
    throw err;
  }
}

module.exports = {
  restoreOrderStock,
  deductOrderStockAtomic,
};

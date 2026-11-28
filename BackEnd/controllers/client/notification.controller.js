const Notification = require('../../models/client/notification.model');

// [GET] /client/notifications
module.exports.getMyNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId, deleted: false })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      Notification.countDocuments({ userId, deleted: false, isRead: false }),
    ]);

    res.json({
      success: true,
      data: notifications,
      unreadCount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi lấy danh sách thông báo: ' + error.message,
    });
  }
};

// [PATCH] /client/notifications/:id/read
module.exports.markAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const updated = await Notification.findOneAndUpdate(
      { _id: id, userId, deleted: false },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy thông báo',
      });
    }

    const unreadCount = await Notification.countDocuments({
      userId,
      deleted: false,
      isRead: false,
    });

    res.json({
      success: true,
      data: updated,
      unreadCount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật trạng thái thông báo: ' + error.message,
    });
  }
};

// [PATCH] /client/notifications/read-all
module.exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user._id;

    await Notification.updateMany(
      { userId, deleted: false, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({
      success: true,
      message: 'Đã đánh dấu tất cả thông báo là đã đọc',
      unreadCount: 0,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Lỗi cập nhật thông báo: ' + error.message,
    });
  }
};

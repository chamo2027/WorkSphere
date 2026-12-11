import Notification from '../models/Notification.js';
import { syncDeadlineNotifications } from '../utils/notifications.js';

/**
 * GET /api/notifications
 */
export async function getNotifications(req, res, next) {
  try {
    await syncDeadlineNotifications(req.user._id);

    const { unreadOnly } = req.query;
    const filter = { userId: req.user._id };
    if (unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('relatedProjectId', 'name')
        .populate('relatedTaskId', 'title status')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/notifications/read-all
 */
export async function markAllAsRead(req, res, next) {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/notifications/:id
 */
export async function markAsRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    res.json({ notification });
  } catch (error) {
    next(error);
  }
}

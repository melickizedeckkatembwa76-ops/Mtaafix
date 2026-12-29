import { Notification } from '../models/Notification.js';
import { ApiResponse } from '../utils/apiResponse.js';

export async function getNotifications(req, res, next) {
  try {
    const { page = 1, limit = 20, unreadOnly } = req.query;

    const query = {};
    if (req.user.role === 'ADMIN') {
      // Admins see notifications sent directly to them OR general broadcast (recipientId is null)
      query.$or = [{ recipientId: req.user._id }, { recipientId: null }];
    } else {
      query.recipientId = req.user._id;
    }

    if (unreadOnly === 'true') {
      query.isRead = false;
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .populate('incidentId', 'trackingNumber title status priority')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ ...query, isRead: false })
    ]);

    return ApiResponse.success(
      res,
      200,
      'Notifications retrieved',
      { notifications, unreadCount },
      {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    );
  } catch (error) {
    next(error);
  }
}

export async function markAsRead(req, res, next) {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return ApiResponse.error(res, 404, 'Notification not found');
    }

    notification.isRead = true;
    await notification.save();

    return ApiResponse.success(res, 200, 'Notification marked as read', { notification });
  } catch (error) {
    next(error);
  }
}

export async function markAllAsRead(req, res, next) {
  try {
    const query = {};
    if (req.user.role === 'ADMIN') {
      query.$or = [{ recipientId: req.user._id }, { recipientId: null }];
    } else {
      query.recipientId = req.user._id;
    }

    const result = await Notification.updateMany(query, { isRead: true });

    return ApiResponse.success(res, 200, 'All notifications marked as read', {
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    next(error);
  }
}

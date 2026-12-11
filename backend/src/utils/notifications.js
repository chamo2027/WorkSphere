import Notification from '../models/Notification.js';
import Task from '../models/Task.js';

/**
 * Create a single in-app notification safely without failing the main request.
 */
export async function createNotification({
  userId,
  title,
  message,
  type = 'task_updated',
  relatedProjectId = null,
  relatedTaskId = null,
}) {
  if (!userId) return null;
  try {
    return await Notification.create({
      userId,
      title,
      message,
      type,
      relatedProjectId,
      relatedTaskId,
    });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
}

/**
 * Generate upcoming deadline reminder notifications (within next 48 hours)
 * idempotently so each task only triggers one active reminder per user.
 */
export async function syncDeadlineNotifications(userId) {
  const now = new Date();
  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const upcomingTasks = await Task.find({
    assignedTo: userId,
    status: { $ne: 'Completed' },
    deadline: { $gte: now, $lte: in48Hours },
  })
    .select('_id title deadline projectId')
    .lean();

  if (upcomingTasks.length === 0) return;

  const existingReminders = await Notification.find({
    userId,
    type: 'deadline_reminder',
    relatedTaskId: { $in: upcomingTasks.map((t) => t._id) },
  })
    .select('relatedTaskId')
    .lean();

  const notifiedTaskIds = new Set(
    existingReminders.map((r) => r.relatedTaskId?.toString()).filter(Boolean)
  );

  const toCreate = upcomingTasks
    .filter((task) => !notifiedTaskIds.has(task._id.toString()))
    .map((task) => ({
      userId,
      title: 'Upcoming Task Deadline',
      message: `Task "${task.title}" is due on ${new Date(task.deadline).toLocaleDateString()}.`,
      type: 'deadline_reminder',
      relatedProjectId: task.projectId,
      relatedTaskId: task._id,
    }));

  if (toCreate.length > 0) {
    await Notification.insertMany(toCreate);
  }
}

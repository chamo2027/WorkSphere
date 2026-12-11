import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import Project from '../models/Project.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import {
  canAccessProject,
  canManageProject,
  getAccessibleProjectIds,
  getIdString,
  isAdmin,
} from '../utils/access.js';
import { createNotification } from '../utils/notifications.js';

/**
 * GET /api/tasks
 */
export async function getTasks(req, res, next) {
  try {
    const { projectId, status, priority, assignedTo, search } = req.query;
    const filter = {};

    if (!isAdmin(req.user)) {
      const accessibleProjectIds = await getAccessibleProjectIds(req.user);
      filter.$or = [
        { projectId: { $in: accessibleProjectIds } },
        { assignedTo: req.user._id },
      ];
    }

    if (projectId) {
      filter.projectId = projectId;
    }
    if (status && TASK_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (priority && TASK_PRIORITIES.includes(priority)) {
      filter.priority = priority;
    }
    if (assignedTo) {
      filter.assignedTo = assignedTo;
    }
    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({ $or: [{ title: regex }, { description: regex }] });
    }

    const tasks = await Task.find(filter)
      .populate('projectId', 'name status manager')
      .populate('assignedTo', 'name email role profileImage')
      .populate('createdBy', 'name email')
      .sort({ deadline: 1, updatedAt: -1 })
      .lean();

    res.json({ tasks });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/tasks
 */
export async function createTask(req, res, next) {
  try {
    const { title, description, priority, status, assignedTo, projectId, startDate, deadline } =
      req.body;

    if (!title || !projectId || !deadline) {
      return res.status(400).json({ message: 'Task title, projectId, and deadline are required.' });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Selected project not found.' });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        message: 'Only the project manager or an administrator can create tasks in this project.',
      });
    }

    const parsedStart = startDate ? new Date(startDate) : new Date();
    const parsedDeadline = new Date(deadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      return res.status(400).json({ message: 'Please provide a valid task deadline.' });
    }
    if (parsedDeadline < parsedStart) {
      return res.status(400).json({ message: 'Task deadline cannot be earlier than start date.' });
    }

    let assigneeId = null;
    if (assignedTo) {
      const assignee = await User.findById(assignedTo).select('_id');
      if (!assignee) {
        return res.status(400).json({ message: 'Assigned user does not exist.' });
      }
      assigneeId = assignee._id;
    }

    const task = await Task.create({
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      priority: priority && TASK_PRIORITIES.includes(priority) ? priority : 'Medium',
      status: status && TASK_STATUSES.includes(status) ? status : 'To Do',
      assignedTo: assigneeId,
      projectId: project._id,
      startDate: parsedStart,
      deadline: parsedDeadline,
      createdBy: req.user._id,
    });

    if (assigneeId && assigneeId.toString() !== req.user._id.toString()) {
      await createNotification({
        userId: assigneeId,
        title: 'New Task Assigned',
        message: `You were assigned "${task.title}" in project "${project.name}".`,
        type: 'task_assigned',
        relatedProjectId: project._id,
        relatedTaskId: task._id,
      });
    }

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name status manager')
      .populate('assignedTo', 'name email role profileImage')
      .populate('createdBy', 'name email')
      .lean();

    res.status(201).json({ task: populated });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/tasks/:id
 */
export async function getTaskById(req, res, next) {
  try {
    const task = await Task.findById(req.params.id)
      .populate('projectId', 'name status manager members createdBy deadline')
      .populate('assignedTo', 'name email role profileImage jobTitle')
      .populate('createdBy', 'name email role')
      .lean();

    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const hasProjectAccess = task.projectId && canAccessProject(req.user, task.projectId);
    const isAssignee = getIdString(task.assignedTo) === req.user._id.toString();

    if (!hasProjectAccess && !isAssignee) {
      return res.status(403).json({ message: 'You do not have access to this task.' });
    }

    res.json({ task });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/tasks/:id
 */
export async function updateTask(req, res, next) {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const project = await Project.findById(task.projectId);
    if (!project) {
      return res.status(404).json({ message: 'Parent project not found.' });
    }

    const isProjectManager = canManageProject(req.user, project);
    const isAssignee = getIdString(task.assignedTo) === req.user._id.toString();
    const isMember = canAccessProject(req.user, project);

    if (!isProjectManager && !isAssignee && !isMember) {
      return res.status(403).json({ message: 'You are not authorized to update this task.' });
    }

    const { title, description, priority, status, assignedTo, startDate, deadline } = req.body;

    // Team members who are not managers can update task status (progress), but not reassign or edit metadata
    if (!isProjectManager) {
      const hasDisallowedEdits =
        title !== undefined ||
        description !== undefined ||
        priority !== undefined ||
        assignedTo !== undefined ||
        startDate !== undefined ||
        deadline !== undefined;

      if (hasDisallowedEdits) {
        return res.status(403).json({
          message: 'Team members can only update task status. Contact the project manager for other edits.',
        });
      }
      if (status !== undefined) {
        if (!TASK_STATUSES.includes(status)) {
          return res.status(400).json({ message: 'Invalid task status.' });
        }
        task.status = status;
      }
    } else {
      const previousAssignee = getIdString(task.assignedTo);
      const previousStatus = task.status;

      if (title !== undefined) {
        if (String(title).trim().length < 2) {
          return res.status(400).json({ message: 'Task title must be at least 2 characters.' });
        }
        task.title = String(title).trim();
      }
      if (description !== undefined) task.description = String(description).trim();
      if (priority !== undefined) {
        if (!TASK_PRIORITIES.includes(priority)) {
          return res.status(400).json({ message: 'Invalid task priority.' });
        }
        task.priority = priority;
      }
      if (status !== undefined) {
        if (!TASK_STATUSES.includes(status)) {
          return res.status(400).json({ message: 'Invalid task status.' });
        }
        task.status = status;
      }
      if (startDate !== undefined) task.startDate = new Date(startDate);
      if (deadline !== undefined) {
        const parsedDeadline = new Date(deadline);
        if (Number.isNaN(parsedDeadline.getTime())) {
          return res.status(400).json({ message: 'Invalid task deadline date.' });
        }
        task.deadline = parsedDeadline;
      }
      if (task.deadline < task.startDate) {
        return res.status(400).json({ message: 'Deadline cannot be earlier than start date.' });
      }
      if (assignedTo !== undefined) {
        if (!assignedTo) {
          task.assignedTo = null;
        } else {
          const assignee = await User.findById(assignedTo).select('_id');
          if (!assignee) {
            return res.status(400).json({ message: 'Assigned user does not exist.' });
          }
          task.assignedTo = assignee._id;
        }
      }

      await task.save();

      const nextAssignee = getIdString(task.assignedTo);
      if (nextAssignee && nextAssignee !== previousAssignee && nextAssignee !== req.user._id.toString()) {
        await createNotification({
          userId: nextAssignee,
          title: 'Task Assigned to You',
          message: `You were assigned "${task.title}" in project "${project.name}".`,
          type: 'task_assigned',
          relatedProjectId: project._id,
          relatedTaskId: task._id,
        });
      } else if (nextAssignee && nextAssignee !== req.user._id.toString()) {
        const statusMsg =
          previousStatus !== task.status
            ? `status changed to ${task.status}`
            : 'details were updated';
        await createNotification({
          userId: nextAssignee,
          title: 'Task Updated',
          message: `Task "${task.title}" ${statusMsg}.`,
          type: 'task_updated',
          relatedProjectId: project._id,
          relatedTaskId: task._id,
        });
      }

      const populated = await Task.findById(task._id)
        .populate('projectId', 'name status manager')
        .populate('assignedTo', 'name email role profileImage')
        .populate('createdBy', 'name email')
        .lean();

      return res.json({ task: populated });
    }

    await task.save();

    // Notify project manager when a team member updates task status
    const managerId = getIdString(project.manager);
    if (managerId && managerId !== req.user._id.toString()) {
      await createNotification({
        userId: managerId,
        title: 'Task Progress Updated',
        message: `${req.user.name} updated "${task.title}" to ${task.status}.`,
        type: 'task_updated',
        relatedProjectId: project._id,
        relatedTaskId: task._id,
      });
    }

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name status manager')
      .populate('assignedTo', 'name email role profileImage')
      .populate('createdBy', 'name email')
      .lean();

    res.json({ task: populated });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/tasks/:id
 */
export async function deleteTask(req, res, next) {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const project = await Project.findById(task.projectId);
    if (project && !canManageProject(req.user, project)) {
      return res.status(403).json({
        message: 'Only the project manager or an administrator can delete this task.',
      });
    }

    await Promise.all([
      Notification.deleteMany({ relatedTaskId: task._id }),
      task.deleteOne(),
    ]);

    res.json({ message: 'Task deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

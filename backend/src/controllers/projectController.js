import Project, { PROJECT_STATUSES } from '../models/Project.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import {
  canAccessProject,
  canManageProject,
  getAccessibleProjectFilter,
  getIdString,
  isManagerRole,
} from '../utils/access.js';
import { createNotification } from '../utils/notifications.js';

function normalizeMembers(members = []) {
  const seen = new Set();
  const normalized = [];
  for (const item of members) {
    const userId = typeof item === 'string' ? item : getIdString(item?.user || item?._id);
    if (!userId || seen.has(userId)) continue;
    seen.add(userId);
    normalized.push({
      user: userId,
      projectRole: typeof item === 'object' && item?.projectRole ? String(item.projectRole).trim() : 'Contributor',
      responsibility:
        typeof item === 'object' && item?.responsibility ? String(item.responsibility).trim() : '',
    });
  }
  return normalized;
}

async function attachTaskStats(projects) {
  if (!projects.length) return [];
  const projectIds = projects.map((p) => p._id);
  const taskCounts = await Task.aggregate([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: '$projectId',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map(taskCounts.map((item) => [item._id.toString(), item]));
  return projects.map((project) => {
    const stat = statsMap.get(project._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
    };
    const progress =
      stat.totalTasks > 0 ? Math.round((stat.completedTasks / stat.totalTasks) * 100) : 0;
    return {
      ...project,
      taskStats: {
        totalTasks: stat.totalTasks,
        completedTasks: stat.completedTasks,
        inProgressTasks: stat.inProgressTasks,
        progress,
      },
    };
  });
}

/**
 * GET /api/projects
 */
export async function getProjects(req, res, next) {
  try {
    const { status, search } = req.query;
    const baseFilter = getAccessibleProjectFilter(req.user);
    const clauses = [baseFilter];

    if (status && PROJECT_STATUSES.includes(status)) {
      clauses.push({ status });
    }
    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      clauses.push({ $or: [{ name: regex }, { description: regex }] });
    }

    const queryFilter = clauses.length === 1 ? clauses[0] : { $and: clauses };

    const projects = await Project.find(queryFilter)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .sort({ updatedAt: -1 })
      .lean();

    const projectsWithStats = await attachTaskStats(projects);
    res.json({ projects: projectsWithStats });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/projects
 */
export async function createProject(req, res, next) {
  try {
    if (!isManagerRole(req.user)) {
      return res.status(403).json({
        message: 'Only Administrators and Project Managers can create projects.',
      });
    }

    const { name, description, startDate, deadline, status, manager, members } = req.body;

    if (!name || !deadline) {
      return res.status(400).json({ message: 'Project name and deadline are required.' });
    }

    const parsedStart = startDate ? new Date(startDate) : new Date();
    const parsedDeadline = new Date(deadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      return res.status(400).json({ message: 'Please provide a valid deadline date.' });
    }
    if (parsedDeadline < parsedStart) {
      return res.status(400).json({ message: 'Deadline cannot be earlier than start date.' });
    }

    const managerId = manager || req.user._id;
    const managerUser = await User.findById(managerId).select('_id name');
    if (!managerUser) {
      return res.status(400).json({ message: 'Selected project manager does not exist.' });
    }

    const normalizedMembers = normalizeMembers(members);

    const project = await Project.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      startDate: parsedStart,
      deadline: parsedDeadline,
      status: status && PROJECT_STATUSES.includes(status) ? status : 'Active',
      manager: managerUser._id,
      members: normalizedMembers,
      createdBy: req.user._id,
    });

    await Promise.all(
      normalizedMembers
        .filter((m) => m.user !== req.user._id.toString())
        .map((m) =>
          createNotification({
            userId: m.user,
            title: 'Added to New Project',
            message: `You were added to project "${project.name}" as ${m.projectRole}.`,
            type: 'team_update',
            relatedProjectId: project._id,
          })
        )
    );

    const populated = await Project.findById(project._id)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .lean();

    const [withStats] = await attachTaskStats([populated]);
    res.status(201).json({ project: withStats });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/projects/:id
 */
export async function getProjectById(req, res, next) {
  try {
    const project = await Project.findById(req.params.id)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .lean();

    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    if (!canAccessProject(req.user, project)) {
      return res.status(403).json({ message: 'You do not have access to this project.' });
    }

    const tasks = await Task.find({ projectId: project._id })
      .populate('assignedTo', 'name email role profileImage')
      .populate('createdBy', 'name email')
      .sort({ deadline: 1 })
      .lean();

    const [withStats] = await attachTaskStats([project]);
    res.json({ project: withStats, tasks });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/projects/:id
 */
export async function updateProject(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        message: 'Only the project manager or an administrator can update this project.',
      });
    }

    const { name, description, startDate, deadline, status, manager, members } = req.body;

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({ message: 'Project name must be at least 2 characters.' });
      }
      project.name = String(name).trim();
    }
    if (description !== undefined) project.description = String(description).trim();
    if (startDate !== undefined) project.startDate = new Date(startDate);
    if (deadline !== undefined) {
      const parsedDeadline = new Date(deadline);
      if (Number.isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({ message: 'Invalid deadline date.' });
      }
      project.deadline = parsedDeadline;
    }
    if (project.deadline < project.startDate) {
      return res.status(400).json({ message: 'Deadline cannot be earlier than start date.' });
    }
    if (status !== undefined) {
      if (!PROJECT_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid project status.' });
      }
      project.status = status;
    }
    if (manager !== undefined) {
      const managerUser = await User.findById(manager).select('_id');
      if (!managerUser) {
        return res.status(400).json({ message: 'Selected manager does not exist.' });
      }
      project.manager = managerUser._id;
    }
    if (members !== undefined) {
      project.members = normalizeMembers(members);
    }

    await project.save();

    const populated = await Project.findById(project._id)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .lean();

    const [withStats] = await attachTaskStats([populated]);
    res.json({ project: withStats });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/projects/:id
 */
export async function deleteProject(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        message: 'Only the project manager or an administrator can delete this project.',
      });
    }

    await Promise.all([
      Task.deleteMany({ projectId: project._id }),
      Notification.deleteMany({ relatedProjectId: project._id }),
      project.deleteOne(),
    ]);

    res.json({ message: 'Project and related tasks deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/projects/:id/members
 * Add or update a team member and their project role/responsibility.
 */
export async function addProjectMember(req, res, next) {
  try {
    const { userId, projectRole = 'Contributor', responsibility = '' } = req.body;
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required.' });
    }

    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({ message: 'Not authorized to manage this project team.' });
    }

    const targetUser = await User.findById(userId).select('_id name');
    if (!targetUser) {
      return res.status(404).json({ message: 'Team member user not found.' });
    }

    const existingIndex = project.members.findIndex((m) => getIdString(m.user) === userId);
    const isNewMember = existingIndex === -1;

    if (isNewMember) {
      project.members.push({
        user: targetUser._id,
        projectRole: String(projectRole).trim() || 'Contributor',
        responsibility: String(responsibility).trim(),
      });
    } else {
      project.members[existingIndex].projectRole = String(projectRole).trim() || 'Contributor';
      project.members[existingIndex].responsibility = String(responsibility).trim();
    }

    await project.save();

    if (isNewMember && userId !== req.user._id.toString()) {
      await createNotification({
        userId,
        title: 'Added to Project Team',
        message: `You were assigned to "${project.name}" as ${projectRole}.`,
        type: 'team_update',
        relatedProjectId: project._id,
      });
    }

    const populated = await Project.findById(project._id)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .lean();

    res.json({ project: populated });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/projects/:id/members/:userId
 */
export async function removeProjectMember(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({ message: 'Not authorized to manage this project team.' });
    }

    project.members = project.members.filter((m) => getIdString(m.user) !== req.params.userId);
    await project.save();

    const populated = await Project.findById(project._id)
      .populate('manager', 'name email role profileImage jobTitle')
      .populate('members.user', 'name email role profileImage jobTitle')
      .lean();

    res.json({ project: populated });
  } catch (error) {
    next(error);
  }
}

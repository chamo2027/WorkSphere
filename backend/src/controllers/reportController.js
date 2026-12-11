import Project from '../models/Project.js';
import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { getAccessibleProjectFilter, isAdmin } from '../utils/access.js';

/**
 * GET /api/reports/summary
 * Returns comprehensive dashboard and reporting statistics scoped to the user's accessible projects.
 */
export async function getReportSummary(req, res, next) {
  try {
    const projectFilter = getAccessibleProjectFilter(req.user);
    const projects = await Project.find(projectFilter)
      .populate('manager', 'name email role')
      .populate('members.user', 'name email role jobTitle')
      .sort({ deadline: 1 })
      .lean();

    const projectIds = projects.map((p) => p._id);
    const taskFilter = isAdmin(req.user)
      ? {}
      : { $or: [{ projectId: { $in: projectIds } }, { assignedTo: req.user._id }] };

    const tasks = await Task.find(taskFilter)
      .populate('projectId', 'name status')
      .populate('assignedTo', 'name email role jobTitle')
      .sort({ updatedAt: -1 })
      .lean();

    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const statusCounts = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
    const priorityCounts = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0]));
    const projectTaskMap = new Map();
    const memberMap = new Map();

    let overdueTasks = 0;

    for (const task of tasks) {
      statusCounts[task.status] = (statusCounts[task.status] || 0) + 1;
      priorityCounts[task.priority] = (priorityCounts[task.priority] || 0) + 1;

      if (task.status !== 'Completed' && task.deadline && new Date(task.deadline) < now) {
        overdueTasks += 1;
      }

      const pid = task.projectId?._id?.toString() || task.projectId?.toString();
      if (pid) {
        if (!projectTaskMap.has(pid)) {
          projectTaskMap.set(pid, { total: 0, completed: 0, inProgress: 0, pending: 0 });
        }
        const entry = projectTaskMap.get(pid);
        entry.total += 1;
        if (task.status === 'Completed') entry.completed += 1;
        else {
          entry.pending += 1;
          if (task.status === 'In Progress') entry.inProgress += 1;
        }
      }

      if (task.assignedTo?._id) {
        const uid = task.assignedTo._id.toString();
        if (!memberMap.has(uid)) {
          memberMap.set(uid, {
            _id: uid,
            name: task.assignedTo.name,
            email: task.assignedTo.email,
            role: task.assignedTo.role,
            jobTitle: task.assignedTo.jobTitle || '',
            totalTasks: 0,
            completedTasks: 0,
            inProgressTasks: 0,
            pendingTasks: 0,
          });
        }
        const mEntry = memberMap.get(uid);
        mEntry.totalTasks += 1;
        if (task.status === 'Completed') mEntry.completedTasks += 1;
        else {
          mEntry.pendingTasks += 1;
          if (task.status === 'In Progress') mEntry.inProgressTasks += 1;
        }
      }
    }

    const totalProjects = projects.length;
    const activeProjects = projects.filter((p) => p.status === 'Active').length;
    const completedProjects = projects.filter((p) => p.status === 'Completed').length;
    const planningProjects = projects.filter((p) => p.status === 'Planning').length;
    const onHoldProjects = projects.filter((p) => p.status === 'On Hold').length;

    const totalTasks = tasks.length;
    const completedTasks = statusCounts['Completed'];
    const pendingTasks = totalTasks - completedTasks;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const projectProgress = projects.map((project) => {
      const stat = projectTaskMap.get(project._id.toString()) || {
        total: 0,
        completed: 0,
        inProgress: 0,
        pending: 0,
      };
      const completionPercentage =
        stat.total > 0 ? Math.round((stat.completed / stat.total) * 100) : 0;
      return {
        _id: project._id,
        name: project.name,
        status: project.status,
        deadline: project.deadline,
        managerName: project.manager?.name || 'Unassigned',
        memberCount: (project.members || []).length,
        totalTasks: stat.total,
        completedTasks: stat.completed,
        inProgressTasks: stat.inProgress,
        pendingTasks: stat.pending,
        completionPercentage,
      };
    });

    const memberSummaries = Array.from(memberMap.values())
      .map((m) => ({
        ...m,
        completionPercentage:
          m.totalTasks > 0 ? Math.round((m.completedTasks / m.totalTasks) * 100) : 0,
      }))
      .sort((a, b) => b.totalTasks - a.totalTasks);

    const upcomingDeadlines = tasks
      .filter(
        (t) =>
          t.status !== 'Completed' &&
          t.deadline &&
          new Date(t.deadline) >= now &&
          new Date(t.deadline) <= in14Days
      )
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 8)
      .map((t) => ({
        _id: t._id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        deadline: t.deadline,
        projectName: t.projectId?.name || 'Project',
        projectId: t.projectId?._id || t.projectId,
        assigneeName: t.assignedTo?.name || 'Unassigned',
      }));

    const recentActivities = [
      ...tasks.slice(0, 6).map((t) => ({
        id: `task-${t._id}`,
        kind: 'task',
        title: t.title,
        subtitle: `${t.projectId?.name || 'Project'} · ${t.status}`,
        updatedAt: t.updatedAt,
        link: `/tasks/${t._id}`,
      })),
      ...projects.slice(0, 4).map((p) => ({
        id: `project-${p._id}`,
        kind: 'project',
        title: p.name,
        subtitle: `Project · ${p.status}`,
        updatedAt: p.updatedAt,
        link: `/projects/${p._id}`,
      })),
    ]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 8);

    res.json({
      overview: {
        totalProjects,
        activeProjects,
        completedProjects,
        planningProjects,
        onHoldProjects,
        totalTasks,
        todoTasks: statusCounts['To Do'],
        inProgressTasks: statusCounts['In Progress'],
        inReviewTasks: statusCounts['In Review'],
        completedTasks,
        pendingTasks,
        overdueTasks,
        completionRate,
      },
      taskDistribution: TASK_STATUSES.map((status) => ({
        name: status,
        value: statusCounts[status],
      })),
      priorityDistribution: TASK_PRIORITIES.map((priority) => ({
        name: priority,
        value: priorityCounts[priority],
      })),
      projectProgress,
      memberSummaries,
      upcomingDeadlines,
      recentActivities,
    });
  } catch (error) {
    next(error);
  }
}

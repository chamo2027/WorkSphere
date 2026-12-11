import User from '../models/User.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export async function seedDatabase({ reset = true } = {}) {
  if (!reset) {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      return { skipped: true };
    }
  }

  await Promise.all([
    Notification.deleteMany({}),
    Task.deleteMany({}),
    Project.deleteMany({}),
    User.deleteMany({}),
  ]);

  const users = await User.create([
    {
      name: 'Alex Morgan',
      email: 'admin@worksphere.io',
      password: 'Password123!',
      role: 'Administrator',
      jobTitle: 'Platform Administrator',
    },
    {
      name: 'Nadeesha Perera',
      email: 'manager@worksphere.io',
      password: 'Password123!',
      role: 'Project Manager',
      jobTitle: 'Senior Project Manager',
    },
    {
      name: 'Kasun Silva',
      email: 'member@worksphere.io',
      password: 'Password123!',
      role: 'Team Member',
      jobTitle: 'Full-Stack Developer',
    },
    {
      name: 'Kavindi Fernando',
      email: 'kavindi@worksphere.io',
      password: 'Password123!',
      role: 'Team Member',
      jobTitle: 'UI/UX Engineer',
    },
    {
      name: 'Dineth Jayawardena',
      email: 'dineth@worksphere.io',
      password: 'Password123!',
      role: 'Project Manager',
      jobTitle: 'Engineering Lead',
    },
  ]);

  const [admin, manager, kasun, kavindi, dineth] = users;

  const projects = await Project.create([
    {
      name: 'WorkSphere Customer Portal',
      description:
        'Design and build the responsive SaaS customer onboarding portal with analytics dashboard and role-based workflows.',
      startDate: daysFromNow(-14),
      deadline: daysFromNow(18),
      status: 'Active',
      manager: manager._id,
      createdBy: admin._id,
      members: [
        {
          user: kasun._id,
          projectRole: 'Backend & API Engineer',
          responsibility: 'REST APIs, JWT auth, and MongoDB query optimization',
        },
        {
          user: kavindi._id,
          projectRole: 'Frontend Designer',
          responsibility: 'Tailwind CSS layout, dashboard charts, and accessibility',
        },
      ],
    },
    {
      name: 'Mobile Inventory Sync API',
      description:
        'Build scalable synchronization endpoints and real-time stock audit logs for warehouse handheld clients.',
      startDate: daysFromNow(-10),
      deadline: daysFromNow(25),
      status: 'Active',
      manager: dineth._id,
      createdBy: dineth._id,
      members: [
        {
          user: kasun._id,
          projectRole: 'API Developer',
          responsibility: 'Express endpoints and integration tests',
        },
      ],
    },
    {
      name: 'Q4 Security & Compliance Audit',
      description:
        'Review authentication flows, RBAC guards, password policies, and input validation across all internal modules.',
      startDate: daysFromNow(-30),
      deadline: daysFromNow(-2),
      status: 'Completed',
      manager: manager._id,
      createdBy: admin._id,
      members: [
        {
          user: kavindi._id,
          projectRole: 'QA Reviewer',
          responsibility: 'Validation checks and regression sign-off',
        },
        {
          user: kasun._id,
          projectRole: 'Security Engineer',
          responsibility: 'Token expiration & bcrypt verification',
        },
      ],
    },
    {
      name: 'Next-Gen Reporting Engine',
      description:
        'Interactive KPI summaries, team velocity visualizations, and printable executive progress reports.',
      startDate: daysFromNow(-2),
      deadline: daysFromNow(35),
      status: 'Planning',
      manager: manager._id,
      createdBy: manager._id,
      members: [
        {
          user: kavindi._id,
          projectRole: 'Data Visualization Lead',
          responsibility: 'Recharts dashboards and exportable report views',
        },
      ],
    },
  ]);

  const [portalProject, inventoryProject, auditProject, reportingProject] = projects;

  const tasks = await Task.create([
    {
      title: 'Implement JWT Auth Middleware',
      description: 'Verify Bearer tokens and attach authenticated user context to Express routes.',
      priority: 'High',
      status: 'Completed',
      assignedTo: kasun._id,
      projectId: portalProject._id,
      startDate: daysFromNow(-12),
      deadline: daysFromNow(-5),
      createdBy: manager._id,
    },
    {
      title: 'Build Responsive Sidebar Navigation',
      description: 'Create collapsible mobile drawer and desktop SaaS sidebar with active route state.',
      priority: 'High',
      status: 'In Progress',
      assignedTo: kavindi._id,
      projectId: portalProject._id,
      startDate: daysFromNow(-4),
      deadline: daysFromNow(1),
      createdBy: manager._id,
    },
    {
      title: 'Integrate Dashboard Progress Charts',
      description: 'Connect Recharts bar and donut charts to /api/reports/summary.',
      priority: 'Medium',
      status: 'In Review',
      assignedTo: kavindi._id,
      projectId: portalProject._id,
      startDate: daysFromNow(-3),
      deadline: daysFromNow(4),
      createdBy: manager._id,
    },
    {
      title: 'Add Project Member Role Assignment',
      description: 'Allow project managers to assign responsibilities when adding team members.',
      priority: 'Urgent',
      status: 'To Do',
      assignedTo: kasun._id,
      projectId: portalProject._id,
      startDate: daysFromNow(0),
      deadline: daysFromNow(2),
      createdBy: manager._id,
    },
    {
      title: 'Write API Integration Test Suite',
      description: 'Cover auth, RBAC, projects, tasks, notifications, and reporting endpoints.',
      priority: 'High',
      status: 'In Progress',
      assignedTo: kasun._id,
      projectId: portalProject._id,
      startDate: daysFromNow(-2),
      deadline: daysFromNow(6),
      createdBy: manager._id,
    },
    {
      title: 'Design Warehouse Stock Schema',
      description: 'Model inventory batch records and Mongoose indexes for fast SKU lookup.',
      priority: 'High',
      status: 'Completed',
      assignedTo: kasun._id,
      projectId: inventoryProject._id,
      startDate: daysFromNow(-9),
      deadline: daysFromNow(-3),
      createdBy: dineth._id,
    },
    {
      title: 'Create Batch Sync REST Endpoint',
      description: 'Handle bulk stock adjustments with request payload validation.',
      priority: 'Urgent',
      status: 'In Progress',
      assignedTo: kasun._id,
      projectId: inventoryProject._id,
      startDate: daysFromNow(-1),
      deadline: daysFromNow(1),
      createdBy: dineth._id,
    },
    {
      title: 'Audit Password Hashing & Token TTL',
      description: 'Confirm bcrypt cost factor and JWT expiration handling across environments.',
      priority: 'High',
      status: 'Completed',
      assignedTo: kasun._id,
      projectId: auditProject._id,
      startDate: daysFromNow(-25),
      deadline: daysFromNow(-12),
      createdBy: manager._id,
    },
    {
      title: 'Verify Protected Route Redirects',
      description: 'Ensure unauthenticated visitors are redirected cleanly to /login.',
      priority: 'Medium',
      status: 'Completed',
      assignedTo: kavindi._id,
      projectId: auditProject._id,
      startDate: daysFromNow(-20),
      deadline: daysFromNow(-8),
      createdBy: manager._id,
    },
    {
      title: 'Draft Executive Summary Wireframes',
      description: 'Prepare KPI grid and printable report layout specifications.',
      priority: 'Low',
      status: 'To Do',
      assignedTo: kavindi._id,
      projectId: reportingProject._id,
      startDate: daysFromNow(0),
      deadline: daysFromNow(10),
      createdBy: manager._id,
    },
  ]);

  await Notification.create([
    {
      userId: kasun._id,
      title: 'New Task Assigned',
      message: 'You were assigned "Add Project Member Role Assignment" in WorkSphere Customer Portal.',
      type: 'task_assigned',
      isRead: false,
      relatedProjectId: portalProject._id,
      relatedTaskId: tasks[3]._id,
    },
    {
      userId: kavindi._id,
      title: 'Upcoming Task Deadline',
      message: 'Task "Build Responsive Sidebar Navigation" is due tomorrow.',
      type: 'deadline_reminder',
      isRead: false,
      relatedProjectId: portalProject._id,
      relatedTaskId: tasks[1]._id,
    },
    {
      userId: manager._id,
      title: 'Task Ready for Review',
      message: 'Kavindi Fernando moved "Integrate Dashboard Progress Charts" to In Review.',
      type: 'task_updated',
      isRead: false,
      relatedProjectId: portalProject._id,
      relatedTaskId: tasks[2]._id,
    },
    {
      userId: admin._id,
      title: 'Audit Project Completed',
      message: 'Q4 Security & Compliance Audit reached 100% task completion.',
      type: 'project_update',
      isRead: true,
      relatedProjectId: auditProject._id,
    },
  ]);

  return {
    usersCount: users.length,
    projectsCount: projects.length,
    tasksCount: tasks.length,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Edit3,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { projectAPI, taskAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import Avatar from '../components/Avatar';
import {
  extractErrorMessage,
  formatDate,
  toDateInputValue,
} from '../utils/formatters';

const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit project modal state
  const [editingProject, setEditingProject] = useState(false);
  const [projectForm, setProjectForm] = useState({});

  // Add member state
  const [memberForm, setMemberForm] = useState({
    userId: '',
    projectRole: 'Developer',
    responsibility: '',
  });

  // Create task modal state
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    status: 'To Do',
    assignedTo: '',
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projData, usersData] = await Promise.all([
        projectAPI.getById(id),
        userAPI.listUsers(),
      ]);
      setProject(projData.project);
      setTasks(projData.tasks || []);
      setAllUsers(usersData.users || []);
      setProjectForm({
        name: projData.project.name,
        description: projData.project.description || '',
        status: projData.project.status,
        startDate: toDateInputValue(projData.project.startDate),
        deadline: toDateInputValue(projData.project.deadline),
        manager: projData.project.manager?._id || '',
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load project details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canManage =
    isAdmin ||
    project?.manager?._id === user?._id ||
    project?.createdBy === user?._id;

  const handleUpdateProject = async (e) => {
    e.preventDefault();
    try {
      await projectAPI.update(id, projectForm);
      setEditingProject(false);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update project.'));
    }
  };

  const handleDeleteProject = async () => {
    if (!window.confirm('Delete this project and all its tasks? This cannot be undone.')) return;
    try {
      await projectAPI.remove(id);
      navigate('/projects');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete project.'));
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberForm.userId) return;
    try {
      await projectAPI.addMember(id, memberForm);
      setMemberForm({ userId: '', projectRole: 'Developer', responsibility: '' });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add member.'));
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      await projectAPI.removeMember(id, userId);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to remove member.'));
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    try {
      await taskAPI.create({
        ...taskForm,
        title: taskForm.title.trim(),
        projectId: id,
        assignedTo: taskForm.assignedTo || null,
      });
      setCreatingTask(false);
      setTaskForm({
        title: '',
        description: '',
        priority: 'Medium',
        status: 'To Do',
        assignedTo: '',
        deadline: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create task.'));
    }
  };

  const handleTaskStatusChange = async (taskId, nextStatus) => {
    try {
      await taskAPI.update(taskId, { status: nextStatus });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update task status.'));
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!project) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || 'Project not found.'}
      </div>
    );
  }

  const progress = project.taskStats?.progress ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
            <StatusBadge status={project.status} type="project" />
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setCreatingTask(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Task
            </button>
            <button
              onClick={() => setEditingProject(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </button>
            <button
              onClick={handleDeleteProject}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Project Overview</h2>
          <p className="text-sm text-slate-600 whitespace-pre-line">
            {project.description || 'No description provided for this project.'}
          </p>

          <div className="grid gap-4 sm:grid-cols-3 pt-2">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Project Manager</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Avatar name={project.manager?.name} size="sm" />
                <span className="text-sm font-semibold text-slate-900">
                  {project.manager?.name}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Timeline</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Calendar className="h-4 w-4 text-slate-400" />
                {formatDate(project.startDate)} → {formatDate(project.deadline)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Completion</p>
              <p className="mt-1 text-lg font-bold text-indigo-600">{progress}%</p>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Team Members Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" />
              Team Members ({(project.members || []).length})
            </h2>
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {(project.members || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No members assigned yet.</p>
            ) : (
              project.members.map((m) => (
                <div
                  key={m.user?._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.user?.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{m.user?.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {m.projectRole}
                        {m.responsibility ? ` · ${m.responsibility}` : ''}
                      </p>
                    </div>
                  </div>
                  {canManage && (
                    <button
                      onClick={() => handleRemoveMember(m.user?._id)}
                      className="text-xs font-medium text-rose-600 hover:text-rose-800 px-1.5 py-1"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {canManage && (
            <form onSubmit={handleAddMember} className="border-t border-slate-100 pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">Add / Update Member</p>
              <select
                value={memberForm.userId}
                onChange={(e) => setMemberForm((p) => ({ ...p, userId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select user...</option>
                {allUsers.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={memberForm.projectRole}
                  onChange={(e) => setMemberForm((p) => ({ ...p, projectRole: e.target.value }))}
                  placeholder="Role (e.g. QA)"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={memberForm.responsibility}
                  onChange={(e) =>
                    setMemberForm((p) => ({ ...p, responsibility: e.target.value }))
                  }
                  placeholder="Responsibility"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!memberForm.userId}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Save Team Member
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Project Tasks Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Project Tasks ({tasks.length})</h2>
          {canManage && (
            <button
              onClick={() => setCreatingTask(true)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              + New Task
            </button>
          )}
        </div>

        {tasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No tasks created in this project yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3 pr-4">Task</th>
                  <th className="pb-3 pr-4">Assignee</th>
                  <th className="pb-3 pr-4">Priority</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <Link
                        to={`/tasks/${task._id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {task.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {task.assignedTo?.name || 'Unassigned'}
                    </td>
                    <td className="py-3 pr-4">
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={task.status}
                        onChange={(e) => handleTaskStatusChange(task._id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                      >
                        {TASK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-xs text-slate-500">{formatDate(task.deadline)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Project Modal */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Edit Project</h3>
            <form onSubmit={handleUpdateProject} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Name</label>
                <input
                  type="text"
                  required
                  value={projectForm.name || ''}
                  onChange={(e) => setProjectForm((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={projectForm.description || ''}
                  onChange={(e) =>
                    setProjectForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Status</label>
                  <select
                    value={projectForm.status || 'Active'}
                    onChange={(e) => setProjectForm((p) => ({ ...p, status: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Planning">Planning</option>
                    <option value="Active">Active</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Deadline</label>
                  <input
                    type="date"
                    value={projectForm.deadline || ''}
                    onChange={(e) => setProjectForm((p) => ({ ...p, deadline: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProject(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {creatingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Add Task to {project.name}</h3>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Task Title *</label>
                <input
                  type="text"
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Implement API Validation"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={taskForm.description}
                  onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Deadline *</label>
                  <input
                    type="date"
                    required
                    value={taskForm.deadline}
                    onChange={(e) => setTaskForm((p) => ({ ...p, deadline: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Assign To</label>
                <select
                  value={taskForm.assignedTo}
                  onChange={(e) => setTaskForm((p) => ({ ...p, assignedTo: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {allUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreatingTask(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  FolderKanban,
  Save,
  Trash2,
} from 'lucide-react';
import { taskAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import Avatar from '../components/Avatar';
import {
  extractErrorMessage,
  formatDate,
  toDateInputValue,
} from '../utils/formatters';

const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];
const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [task, setTask] = useState(null);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [taskData, userData] = await Promise.all([
        taskAPI.getById(id),
        userAPI.listUsers(),
      ]);
      const t = taskData.task;
      setTask(t);
      setUsers(userData.users || []);
      setForm({
        title: t.title,
        description: t.description || '',
        priority: t.priority,
        status: t.status,
        assignedTo: t.assignedTo?._id || '',
        startDate: toDateInputValue(t.startDate),
        deadline: toDateInputValue(t.deadline),
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const canManage =
    isAdmin ||
    task?.projectId?.manager === user?._id ||
    task?.projectId?.manager?._id === user?._id ||
    task?.projectId?.createdBy === user?._id;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = canManage
        ? { ...form, assignedTo: form.assignedTo || null }
        : { status: form.status };
      const res = await taskAPI.update(id, payload);
      setTask((prev) => ({ ...prev, ...res.task }));
      setMessage('Task updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await taskAPI.remove(id);
      navigate('/tasks');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete task.'));
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!task) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || 'Task not found.'}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            to="/tasks"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Tasks
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{task.title}</h1>
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
          </div>
        </div>
        {canManage && (
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 self-start"
          >
            <Trash2 className="h-4 w-4" />
            Delete Task
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {canManage ? 'Edit Task Details' : 'Update Task Progress'}
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700">Title</label>
            <input
              type="text"
              disabled={!canManage}
              value={form.title || ''}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Description</label>
            <textarea
              rows={4}
              disabled={!canManage}
              value={form.description || ''}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Status</label>
              <select
                value={form.status || 'To Do'}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Priority</label>
              <select
                disabled={!canManage}
                value={form.priority || 'Medium'}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
              >
                {TASK_PRIORITIES.map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Start Date</label>
              <input
                type="date"
                disabled={!canManage}
                value={form.startDate || ''}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Deadline</label>
              <input
                type="date"
                disabled={!canManage}
                value={form.deadline || ''}
                onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Assigned To</label>
            <select
              disabled={!canManage}
              value={form.assignedTo || ''}
              onChange={(e) => setForm((p) => ({ ...p, assignedTo: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Context</h3>
            <div>
              <p className="text-xs text-slate-500">Project</p>
              <Link
                to={`/projects/${task.projectId?._id}`}
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <FolderKanban className="h-4 w-4" />
                {task.projectId?.name}
              </Link>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assignee</p>
              <div className="mt-1.5 flex items-center gap-2">
                <Avatar name={task.assignedTo?.name || '?'} size="sm" />
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {task.assignedTo?.name || 'Unassigned'}
                  </p>
                  <p className="text-xs text-slate-500">{task.assignedTo?.email || ''}</p>
                </div>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Dates</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {formatDate(task.startDate)} → {formatDate(task.deadline)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Created By</p>
              <p className="mt-1 text-xs font-medium text-slate-700">
                {task.createdBy?.name || '—'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, FolderPlus } from 'lucide-react';
import { projectAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../utils/formatters';

export default function CreateProjectPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    name: '',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    status: 'Active',
    manager: user?._id || '',
  });
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadUsers() {
      try {
        const data = await userAPI.listUsers();
        setUsers(data.users || []);
      } catch {
        // Ignore if user list fails
      }
    }
    loadUsers();
  }, []);

  const toggleMember = (memberUser) => {
    setSelectedMembers((prev) => {
      const exists = prev.some((m) => m.user === memberUser._id);
      if (exists) {
        return prev.filter((m) => m.user !== memberUser._id);
      }
      return [
        ...prev,
        { user: memberUser._id, projectRole: 'Contributor', responsibility: '' },
      ];
    });
  };

  const updateMemberRole = (userId, projectRole) => {
    setSelectedMembers((prev) =>
      prev.map((m) => (m.user === userId ? { ...m, projectRole } : m))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || form.name.trim().length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }
    if (!form.deadline) {
      setError('Project deadline is required.');
      return;
    }
    if (form.startDate && new Date(form.deadline) < new Date(form.startDate)) {
      setError('Deadline cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await projectAPI.create({
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        members: selectedMembers,
      });
      navigate(`/projects/${res.project._id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create project.'));
    } finally {
      setSubmitting(false);
    }
  };

  const managerCandidates = users.filter(
    (u) => u.role === 'Project Manager' || u.role === 'Administrator'
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Create New Project</h1>
        <p className="text-sm text-slate-500">
          Set project timeline, assign a project manager, and invite team members
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5"
      >
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">Project Name *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g., Customer Onboarding Redesign"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Outline project goals, deliverables, and key milestones..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Start Date</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Deadline *</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="Planning">Planning</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Project Manager</label>
            <select
              value={form.manager}
              onChange={(e) => setForm((p) => ({ ...p, manager: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {managerCandidates.length === 0 && (
                <option value={user?._id}>{user?.name}</option>
              )}
              {managerCandidates.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Add Team Members & Project Roles
          </label>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
            {users.map((u) => {
              const selected = selectedMembers.find((m) => m.user === u._id);
              return (
                <div key={u._id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selected)}
                      onChange={() => toggleMember(u)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">
                        {u.email} · {u.role}
                      </p>
                    </div>
                  </label>
                  {selected && (
                    <input
                      type="text"
                      value={selected.projectRole}
                      onChange={(e) => updateMemberRole(u._id, e.target.value)}
                      placeholder="Project Role"
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to="/projects"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <FolderPlus className="h-4 w-4" />
            {submitting ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}

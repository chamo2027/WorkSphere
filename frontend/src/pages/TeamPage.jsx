import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Shield, UserPlus, Users } from 'lucide-react';
import { projectAPI, reportAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { extractErrorMessage } from '../utils/formatters';

export default function TeamPage() {
  const { user, isAdmin, isManager } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [users, setUsers] = useState([]);
  const [memberSummaries, setMemberSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [memberForm, setMemberForm] = useState({
    userId: '',
    projectRole: 'Developer',
    responsibility: '',
  });

  const loadTeamData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, userRes, reportRes] = await Promise.all([
        projectAPI.getAll(),
        userAPI.listUsers(),
        reportAPI.getSummary(),
      ]);
      const projList = projRes.projects || [];
      setProjects(projList);
      setUsers(userRes.users || []);
      setMemberSummaries(reportRes.memberSummaries || []);
      setSelectedProjectId((prev) =>
        prev && projList.some((p) => p._id === prev) ? prev : projList[0]?._id || ''
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load team data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const selectedProject = projects.find((p) => p._id === selectedProjectId);
  const canManageSelected =
    isAdmin ||
    selectedProject?.manager?._id === user?._id ||
    selectedProject?.createdBy === user?._id;

  const summaryMap = new Map(memberSummaries.map((m) => [m._id, m]));

  const handleAssignMember = async (e) => {
    e.preventDefault();
    if (!selectedProjectId || !memberForm.userId) return;
    setError('');
    try {
      await projectAPI.addMember(selectedProjectId, memberForm);
      setMemberForm({ userId: '', projectRole: 'Developer', responsibility: '' });
      loadTeamData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update project team.'));
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!selectedProjectId) return;
    try {
      await projectAPI.removeMember(selectedProjectId, userId);
      loadTeamData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to remove member.'));
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await userAPI.updateRole(userId, nextRole);
      loadTeamData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update system role.'));
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
        <p className="text-sm text-slate-500">
          Organize project teams, assign roles & responsibilities, and monitor member progress
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Project Team Roster */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Project Team Roster</h2>
          </div>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {projects.length === 0 && <option value="">No accessible projects</option>}
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({(p.members || []).length} members)
              </option>
            ))}
          </select>
        </div>

        {selectedProject && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-3">
              <div className="rounded-xl bg-indigo-50/70 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar name={selectedProject.manager?.name} size="md" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedProject.manager?.name}
                    </p>
                    <p className="text-xs text-indigo-700 font-medium">Project Manager</p>
                  </div>
                </div>
                <Link
                  to={`/projects/${selectedProject._id}`}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Open Project →
                </Link>
              </div>

              {(selectedProject.members || []).length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No additional team members assigned to this project yet.
                </p>
              ) : (
                selectedProject.members.map((m) => {
                  const stats = summaryMap.get(m.user?._id) || {
                    totalTasks: 0,
                    completedTasks: 0,
                    completionPercentage: 0,
                  };
                  return (
                    <div
                      key={m.user?._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={m.user?.name} size="md" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{m.user?.name}</p>
                          <p className="text-xs text-slate-500">
                            {m.projectRole}
                            {m.responsibility ? ` · ${m.responsibility}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-xs font-semibold text-slate-800">
                            {stats.completedTasks}/{stats.totalTasks} tasks done
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {stats.completionPercentage}% completion
                          </p>
                        </div>
                        {canManageSelected && (
                          <button
                            onClick={() => handleRemoveMember(m.user?._id)}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {canManageSelected && isManager && (
              <form
                onSubmit={handleAssignMember}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 h-fit"
              >
                <h3 className="text-sm font-semibold text-slate-900">Assign Member & Role</h3>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Team Member</label>
                  <select
                    value={memberForm.userId}
                    onChange={(e) => setMemberForm((p) => ({ ...p, userId: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="">Choose member...</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Project Role</label>
                  <input
                    type="text"
                    value={memberForm.projectRole}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, projectRole: e.target.value }))
                    }
                    placeholder="e.g., Backend Developer"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Responsibilities
                  </label>
                  <input
                    type="text"
                    value={memberForm.responsibility}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, responsibility: e.target.value }))
                    }
                    placeholder="Key focus area"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!memberForm.userId}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  Assign to Project
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Organization Directory & Admin Role Control */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Team Directory & Individual Task Progress
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="pb-3 pr-4">Member</th>
                <th className="pb-3 pr-4">Job Title</th>
                <th className="pb-3 pr-4">System Role</th>
                <th className="pb-3 pr-4">Assigned Tasks</th>
                <th className="pb-3">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const stat = summaryMap.get(u._id) || {
                  totalTasks: 0,
                  completedTasks: 0,
                  completionPercentage: 0,
                };
                return (
                  <tr key={u._id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} src={u.profileImage} size="sm" />
                        <div>
                          <p className="font-medium text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{u.jobTitle || '—'}</td>
                    <td className="py-3 pr-4">
                      {isAdmin && u._id !== user?._id ? (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium"
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Project Manager">Project Manager</option>
                          <option value="Team Member">Team Member</option>
                        </select>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {u.role}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {stat.completedTasks} / {stat.totalTasks}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${stat.completionPercentage}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-700">
                          {stat.completionPercentage}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

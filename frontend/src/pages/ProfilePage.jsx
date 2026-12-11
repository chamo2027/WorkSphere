import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Save, User } from 'lucide-react';
import { userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { extractErrorMessage, formatDate } from '../utils/formatters';

export default function ProfilePage() {
  const { updateUserLocal } = useAuth();
  const [profile, setProfile] = useState(null);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [assignedTasks, setAssignedTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [infoForm, setInfoForm] = useState({
    name: '',
    email: '',
    jobTitle: '',
    profileImage: '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const data = await userAPI.getProfile();
        setProfile(data.user);
        setAssignedProjects(data.assignedProjects || []);
        setAssignedTasks(data.assignedTasks || []);
        setInfoForm({
          name: data.user.name || '',
          email: data.user.email || '',
          jobTitle: data.user.jobTitle || '',
          profileImage: data.user.profileImage || '',
        });
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load profile.'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingInfo(true);
    try {
      const res = await userAPI.updateProfile(infoForm);
      setProfile(res.user);
      updateUserLocal(res.user);
      setSuccess('Profile details updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update profile.'));
    } finally {
      setSavingInfo(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (passwordForm.newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await userAPI.updateProfile({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setSuccess('Password updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update password.'));
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <Avatar name={profile?.name} src={profile?.profileImage} size="lg" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{profile?.name}</h1>
          <p className="text-sm text-slate-500">
            {profile?.email} · {profile?.role}
            {profile?.jobTitle ? ` · ${profile.jobTitle}` : ''}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Info Form */}
        <form
          onSubmit={handleSaveInfo}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Personal Information</h2>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={infoForm.name}
              onChange={(e) => setInfoForm((p) => ({ ...p, name: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email Address</label>
            <input
              type="email"
              required
              value={infoForm.email}
              onChange={(e) => setInfoForm((p) => ({ ...p, email: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Job Title</label>
            <input
              type="text"
              value={infoForm.jobTitle}
              onChange={(e) => setInfoForm((p) => ({ ...p, jobTitle: e.target.value }))}
              placeholder="e.g., Full-Stack Developer"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Profile Image URL (optional)
            </label>
            <input
              type="url"
              value={infoForm.profileImage}
              onChange={(e) => setInfoForm((p) => ({ ...p, profileImage: e.target.value }))}
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingInfo}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingInfo ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Update Password Form */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Current Password</label>
            <input
              type="password"
              required
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">New Password</label>
            <input
              type="password"
              required
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={passwordForm.confirmNewPassword}
              onChange={(e) =>
                setPasswordForm((p) => ({ ...p, confirmNewPassword: e.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingPwd}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Assigned Projects & Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            My Projects ({assignedProjects.length})
          </h2>
          {assignedProjects.length === 0 ? (
            <p className="text-sm text-slate-500">No projects assigned yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {assignedProjects.map((p) => (
                <Link
                  key={p._id}
                  to={`/projects/${p._id}`}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">Due {formatDate(p.deadline)}</p>
                  </div>
                  <StatusBadge status={p.status} type="project" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            My Assigned Tasks ({assignedTasks.length})
          </h2>
          {assignedTasks.length === 0 ? (
            <p className="text-sm text-slate-500">No tasks assigned to you yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {assignedTasks.map((t) => (
                <Link
                  key={t._id}
                  to={`/tasks/${t._id}`}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.projectId?.name || 'Project'} · Due {formatDate(t.deadline)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

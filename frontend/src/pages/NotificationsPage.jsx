import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  ClipboardList,
  Users,
} from 'lucide-react';
import { notificationAPI } from '../services/api';
import { extractErrorMessage, formatDate } from '../utils/formatters';

const TYPE_META = {
  task_assigned: { icon: ClipboardList, badge: 'bg-indigo-50 text-indigo-600' },
  task_updated: { icon: Bell, badge: 'bg-blue-50 text-blue-600' },
  deadline_reminder: { icon: CalendarClock, badge: 'bg-amber-50 text-amber-600' },
  team_update: { icon: Users, badge: 'bg-emerald-50 text-emerald-600' },
  project_update: { icon: Bell, badge: 'bg-violet-50 text-violet-600' },
};

export default function NotificationsPage() {
  const outletCtx = useOutletContext();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await notificationAPI.getAll(unreadOnly ? { unreadOnly: true } : {});
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      outletCtx?.refreshUnreadCount?.();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, outletCtx]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      loadNotifications();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      loadNotifications();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark all as read.'));
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">
            Stay up to date with task assignments, updates, and upcoming deadlines ({unreadCount}{' '}
            unread)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setUnreadOnly((v) => !v)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              unreadOnly
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {unreadOnly ? 'Showing Unread' : 'Filter: Unread Only'}
          </button>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">All caught up!</h3>
          <p className="mt-1 text-sm text-slate-500">
            {unreadOnly ? 'You have no unread notifications.' : 'No notifications yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const meta = TYPE_META[item.type] || TYPE_META.task_updated;
            const Icon = meta.icon;
            const targetLink = item.relatedTaskId?._id
              ? `/tasks/${item.relatedTaskId._id}`
              : item.relatedProjectId?._id
              ? `/projects/${item.relatedProjectId._id}`
              : null;

            return (
              <div
                key={item._id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                  item.isRead
                    ? 'border-slate-200 bg-white'
                    : 'border-indigo-200 bg-indigo-50/40'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.badge}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600" title="Unread" />
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">{item.message}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-400">
                      <span>{formatDate(item.createdAt)}</span>
                      {targetLink && (
                        <Link
                          to={targetLink}
                          className="font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          View Details →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {!item.isRead && (
                  <button
                    onClick={() => handleMarkRead(item._id)}
                    className="inline-flex items-center gap-1 self-end sm:self-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Mark Read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

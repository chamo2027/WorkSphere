import Project from '../models/Project.js';

/**
 * Extract string ID from either a populated document or an ObjectId.
 */
export function getIdString(entity) {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  return entity.toString();
}

export function isAdmin(user) {
  return user?.role === 'Administrator';
}

export function isManagerRole(user) {
  return user?.role === 'Project Manager' || user?.role === 'Administrator';
}

/**
 * Return MongoDB filter for projects the user is authorized to view.
 */
export function getAccessibleProjectFilter(user) {
  if (isAdmin(user)) return {};
  return {
    $or: [{ manager: user._id }, { 'members.user': user._id }, { createdBy: user._id }],
  };
}

/**
 * Determine whether the user can view the given project.
 */
export function canAccessProject(user, project) {
  if (!user || !project) return false;
  if (isAdmin(user)) return true;
  const userId = getIdString(user._id);
  if (getIdString(project.manager) === userId) return true;
  if (getIdString(project.createdBy) === userId) return true;
  return (project.members || []).some((m) => getIdString(m.user) === userId);
}

/**
 * Determine whether the user can modify project settings, team members, or tasks inside it.
 */
export function canManageProject(user, project) {
  if (!user || !project) return false;
  if (isAdmin(user)) return true;
  const userId = getIdString(user._id);
  return getIdString(project.manager) === userId || getIdString(project.createdBy) === userId;
}

/**
 * Fetch IDs of all projects accessible to the user.
 */
export async function getAccessibleProjectIds(user) {
  const filter = getAccessibleProjectFilter(user);
  const projects = await Project.find(filter).select('_id').lean();
  return projects.map((p) => p._id);
}

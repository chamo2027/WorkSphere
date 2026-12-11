import User, { USER_ROLES } from '../models/User.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import { getAccessibleProjectFilter } from '../utils/access.js';

/**
 * GET /api/users/profile
 */
export async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('-password').lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const [assignedProjects, assignedTasks] = await Promise.all([
      Project.find(getAccessibleProjectFilter(req.user))
        .select('name status deadline manager')
        .populate('manager', 'name email')
        .sort({ deadline: 1 })
        .lean(),
      Task.find({ assignedTo: req.user._id })
        .select('title status priority deadline projectId')
        .populate('projectId', 'name')
        .sort({ deadline: 1 })
        .lean(),
    ]);

    res.json({
      user,
      assignedProjects,
      assignedTasks,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/users/profile
 */
export async function updateProfile(req, res, next) {
  try {
    const { name, email, profileImage, jobTitle, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      user.name = String(name).trim();
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).toLowerCase().trim();
      if (normalizedEmail !== user.email) {
        const duplicate = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
        if (duplicate) {
          return res.status(409).json({ message: 'That email address is already in use.' });
        }
        user.email = normalizedEmail;
      }
    }

    if (profileImage !== undefined) {
      user.profileImage = String(profileImage).trim();
    }

    if (jobTitle !== undefined) {
      user.jobTitle = String(jobTitle).trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const isValid = await user.comparePassword(String(currentPassword));
      if (!isValid) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters.' });
      }
      user.password = String(newPassword);
    }

    await user.save();

    const updatedUser = await User.findById(user._id).select('-password').lean();
    res.json({
      message: 'Profile updated successfully.',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/users
 * List users so managers/admins can assign project managers & team members.
 */
export async function listUsers(req, res, next) {
  try {
    const { role, search } = req.query;
    const filter = {};
    if (role && USER_ROLES.includes(role)) {
      filter.role = role;
    }
    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { jobTitle: regex }];
    }

    const users = await User.find(filter)
      .select('name email role profileImage jobTitle createdAt')
      .sort({ name: 1 })
      .lean();

    res.json({ users });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/users/:id/role
 * Administrator-only endpoint to update a user's system role.
 */
export async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body;
    if (!USER_ROLES.includes(role)) {
      return res.status(400).json({ message: `Invalid role. Must be one of: ${USER_ROLES.join(', ')}` });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    user.role = role;
    await user.save();
    res.json({ message: 'User role updated.', user });
  } catch (error) {
    next(error);
  }
}

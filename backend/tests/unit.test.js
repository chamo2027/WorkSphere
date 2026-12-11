import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Project from '../src/models/Project.js';
import Task from '../src/models/Task.js';
import Notification from '../src/models/Notification.js';
import { generateToken } from '../src/utils/generateToken.js';
import {
  canAccessProject,
  canManageProject,
  getAccessibleProjectFilter,
  isAdmin,
  isManagerRole,
} from '../src/utils/access.js';
import { errorHandler, notFound } from '../src/middleware/errorHandler.js';

describe('WorkSphere Backend Unit & Route Validation Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('RBAC & Access Helpers', () => {
    const admin = { _id: 'u1', role: 'Administrator' };
    const manager = { _id: 'u2', role: 'Project Manager' };
    const member = { _id: 'u3', role: 'Team Member' };
    const outsider = { _id: 'u4', role: 'Team Member' };

    const project = {
      _id: 'p1',
      manager: 'u2',
      createdBy: 'u2',
      members: [{ user: 'u3', projectRole: 'Developer' }],
    };

    it('correctly identifies admin and manager roles', () => {
      expect(isAdmin(admin)).toBe(true);
      expect(isAdmin(manager)).toBe(false);
      expect(isManagerRole(admin)).toBe(true);
      expect(isManagerRole(manager)).toBe(true);
      expect(isManagerRole(member)).toBe(false);
    });

    it('enforces project access and management rules', () => {
      expect(canAccessProject(admin, project)).toBe(true);
      expect(canAccessProject(manager, project)).toBe(true);
      expect(canAccessProject(member, project)).toBe(true);
      expect(canAccessProject(outsider, project)).toBe(false);

      expect(canManageProject(admin, project)).toBe(true);
      expect(canManageProject(manager, project)).toBe(true);
      expect(canManageProject(member, project)).toBe(false);
    });

    it('builds correct MongoDB filter for accessible projects', () => {
      expect(getAccessibleProjectFilter(admin)).toEqual({});
      expect(getAccessibleProjectFilter(member)).toEqual({
        $or: [{ manager: 'u3' }, { 'members.user': 'u3' }, { createdBy: 'u3' }],
      });
    });
  });

  describe('Error Handling Middleware', () => {
    it('returns 404 from notFound and formats duplicate key errors', () => {
      const next = vi.fn();
      notFound({ originalUrl: '/api/missing' }, {}, next);
      expect(next).toHaveBeenCalledOnce();
      expect(next.mock.calls[0][0].statusCode).toBe(404);

      const res = {
        statusCode: 200,
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };
      errorHandler({ code: 11000, keyValue: { email: 'a@b.com' } }, {}, res, vi.fn());
      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'An account or record with that email already exists.',
        })
      );
    });

    it('formats Mongoose CastError as 400', () => {
      const res = { statusCode: 200, status: vi.fn().mockReturnThis(), json: vi.fn() };
      const err = new mongoose.Error.CastError('ObjectId', 'bad-id', 'id');
      errorHandler(err, {}, res, vi.fn());
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('HTTP Endpoints, Auth Middleware & Validation (Mocked DB)', () => {
    it('serves health endpoint', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('rejects missing/invalid JWT on protected routes', async () => {
      const resNoAuth = await request(app).get('/api/projects');
      expect(resNoAuth.status).toBe(401);

      const resBadToken = await request(app)
        .get('/api/projects')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(resBadToken.status).toBe(401);
    });

    it('validates registration fields and blocks self-registration as Administrator', async () => {
      const missingRes = await request(app).post('/api/auth/register').send({ email: 'a@b.com' });
      expect(missingRes.status).toBe(400);

      const shortPwdRes = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'test@worksphere.io',
        password: '123',
      });
      expect(shortPwdRes.status).toBe(400);

      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      const adminReg = await request(app).post('/api/auth/register').send({
        name: 'Admin Wannabe',
        email: 'wannabe@worksphere.io',
        password: 'Password123!',
        role: 'Administrator',
      });
      expect(adminReg.status).toBe(400);
    });

    it('allows authenticated Project Manager to list projects and validates project creation', async () => {
      const mgrUser = {
        _id: '507f1f77bcf86cd799439011',
        name: 'Nadeesha Perera',
        email: 'manager@worksphere.io',
        role: 'Project Manager',
      };
      const token = generateToken(mgrUser);

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(mgrUser),
      });

      // Validation check: missing deadline
      const badCreate = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Missing Deadline' });
      expect(badCreate.status).toBe(400);

      // List projects
      vi.spyOn(Project, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      });
      const listRes = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.projects).toEqual([]);
    });

    it('blocks Team Member from creating projects and restricts role updates to Admin', async () => {
      const memUser = {
        _id: '507f1f77bcf86cd799439012',
        name: 'Kasun Silva',
        email: 'member@worksphere.io',
        role: 'Team Member',
      };
      const token = generateToken(memUser);

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(memUser),
      });

      const createProjRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Blocked Project',
          deadline: '2026-12-31',
        });
      expect(createProjRes.status).toBe(403);

      const roleRes = await request(app)
        .put('/api/users/507f1f77bcf86cd799439011/role')
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'Administrator' });
      expect(roleRes.status).toBe(403);
    });

    it('marks notifications as read for authenticated user', async () => {
      const memUser = {
        _id: '507f1f77bcf86cd799439012',
        name: 'Kasun Silva',
        email: 'member@worksphere.io',
        role: 'Team Member',
      };
      const token = generateToken(memUser);

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(memUser),
      });
      vi.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue({
        _id: 'n1',
        userId: memUser._id,
        isRead: true,
      });

      const res = await request(app)
        .put('/api/notifications/n1')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.notification.isRead).toBe(true);
    });

    it('validates task creation required fields', async () => {
      const mgrUser = {
        _id: '507f1f77bcf86cd799439011',
        name: 'Nadeesha Perera',
        email: 'manager@worksphere.io',
        role: 'Project Manager',
      };
      const token = generateToken(mgrUser);

      vi.spyOn(User, 'findById').mockReturnValue({
        select: vi.fn().mockResolvedValue(mgrUser),
      });
      vi.spyOn(Task, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      });

      const badTask = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Incomplete Task' });
      expect(badTask.status).toBe(400);
    });
  });
});

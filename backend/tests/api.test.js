import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.js';

let mongoServer;

beforeAll(async () => {
  if (process.env.TEST_MONGO_URI) {
    await mongoose.connect(process.env.TEST_MONGO_URI);
  } else {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

async function registerUser(overrides = {}) {
  const payload = {
    name: 'Test User',
    email: `user-${Math.random().toString(36).slice(2)}@worksphere.io`,
    password: 'Password123!',
    role: 'Project Manager',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, payload };
}

describe('WorkSphere Backend API', () => {
  it('registers, logs in, and prevents duplicate emails or invalid passwords', async () => {
    const { res: regRes, payload } = await registerUser({
      name: 'Nadeesha Perera',
      email: 'nadeesha@worksphere.io',
      role: 'Project Manager',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.email).toBe('nadeesha@worksphere.io');
    expect(regRes.body.user.password).toBeUndefined();

    const dupRes = await request(app).post('/api/auth/register').send(payload);
    expect(dupRes.status).toBe(409);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: payload.password });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.token).toBeTruthy();
  });

  it('blocks unauthenticated requests and enforces role-based access control', async () => {
    const unauth = await request(app).get('/api/projects');
    expect(unauth.status).toBe(401);

    const { res: memberReg } = await registerUser({
      name: 'Kasun Member',
      email: 'kasun@worksphere.io',
      role: 'Team Member',
    });

    const createAsMember = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${memberReg.body.token}`)
      .send({
        name: 'Unauthorized Project',
        deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      });

    expect(createAsMember.status).toBe(403);
  });

  it('supports full project, team member, task, notification, and report workflows', async () => {
    const { res: managerRes } = await registerUser({
      name: 'Manager One',
      email: 'mgr@worksphere.io',
      role: 'Project Manager',
    });
    const { res: memberRes } = await registerUser({
      name: 'Member One',
      email: 'mem@worksphere.io',
      role: 'Team Member',
    });
    const { res: outsiderRes } = await registerUser({
      name: 'Outsider',
      email: 'outsider@worksphere.io',
      role: 'Team Member',
    });

    const mgrToken = managerRes.body.token;
    const memToken = memberRes.body.token;
    const memId = memberRes.body.user._id;

    // 1. Create project
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({
        name: 'Alpha Launch',
        description: 'Core MVP delivery',
        deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
        status: 'Active',
      });
    expect(projectRes.status).toBe(201);
    const projectId = projectRes.body.project._id;

    // 2. Add team member to project
    const addMemberRes = await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({
        userId: memId,
        projectRole: 'Frontend Developer',
        responsibility: 'Build React UI',
      });
    expect(addMemberRes.status).toBe(200);
    expect(addMemberRes.body.project.members).toHaveLength(1);

    // 3. Outsider cannot access the project
    const outsiderGet = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${outsiderRes.body.token}`);
    expect(outsiderGet.status).toBe(403);

    // 4. Create task assigned to member (triggers notification)
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${mgrToken}`)
      .send({
        title: 'Build Login Screen',
        description: 'Implement validation and JWT persistence',
        priority: 'High',
        status: 'To Do',
        assignedTo: memId,
        projectId,
        deadline: new Date(Date.now() + 24 * 3600000).toISOString(),
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.task._id;

    // 5. Member checks notifications and sees assignment + deadline reminder
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${memToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.notifications.length).toBeGreaterThanOrEqual(1);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    const firstNotifId = notifRes.body.notifications[0]._id;
    const markReadRes = await request(app)
      .put(`/api/notifications/${firstNotifId}`)
      .set('Authorization', `Bearer ${memToken}`);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.notification.isRead).toBe(true);

    // 6. Member updates task status to Completed, but cannot reassign or change title
    const forbiddenEdit = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memToken}`)
      .send({ title: 'Hacked Title' });
    expect(forbiddenEdit.status).toBe(403);

    const statusUpdate = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memToken}`)
      .send({ status: 'Completed' });
    expect(statusUpdate.status).toBe(200);
    expect(statusUpdate.body.task.status).toBe('Completed');

    // 7. Report summary reflects 100% completion
    const reportRes = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.overview.totalProjects).toBe(1);
    expect(reportRes.body.overview.completedTasks).toBe(1);
    expect(reportRes.body.overview.completionRate).toBe(100);

    // 8. Delete task and project
    const delTask = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(delTask.status).toBe(200);

    const delProject = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${mgrToken}`);
    expect(delProject.status).toBe(200);
  });

  it('allows profile updates, password changes, and admin role management', async () => {
    const admin = await User.create({
      name: 'Admin User',
      email: 'sysadmin@worksphere.io',
      password: 'Password123!',
      role: 'Administrator',
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: 'Password123!' });
    const adminToken = adminLogin.body.token;

    const { res: memRes } = await registerUser({
      name: 'Dev User',
      email: 'dev@worksphere.io',
      role: 'Team Member',
    });
    const memToken = memRes.body.token;

    const profileUpdate = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${memToken}`)
      .send({
        name: 'Dev User Updated',
        jobTitle: 'Backend Engineer',
        currentPassword: 'Password123!',
        newPassword: 'NewPassword456!',
      });
    expect(profileUpdate.status).toBe(200);
    expect(profileUpdate.body.user.name).toBe('Dev User Updated');

    const promoteRes = await request(app)
      .put(`/api/users/${memRes.body.user._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'Project Manager' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.user.role).toBe('Project Manager');
  });
});

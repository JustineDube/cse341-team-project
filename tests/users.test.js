import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import bcrypt from 'bcrypt';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const createAdminAgent = async () => {
  const adminRole = await Role.findOne({ name: 'admin' });
  await User.create({
    displayName: 'Admin User',
    username: 'admin-user',
    email: 'admin@example.com',
    passwordHash: await bcrypt.hash('password123', 4),
    role: adminRole._id
  });
  const agent = request.agent(app);
  await agent.post('/login').type('form').send({
    identifier: 'admin@example.com',
    password: 'password123'
  });
  return agent;
};

describe('Protected user admin', () => {
  test('signed-out user page redirects to login', async () => {
    const response = await request(app).get('/admin/users');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/login');
  });

  test('signed-out user API returns 401', async () => {
    const response = await request(app).get('/api/users');
    expect(response.status).toBe(401);
  });

  test('customer API returns only their own user', async () => {
    const agent = request.agent(app);
    await agent.post('/register').type('form').send({
      displayName: 'Own User',
      username: 'ownuser',
      email: 'own@example.com',
      password: 'password123',
      confirmPassword: 'password123'
    });
    await agent.post('/login').type('form').send({
      identifier: 'own@example.com',
      password: 'password123'
    });
    const response = await agent.get('/api/users');
    expect(response.status).toBe(200);
    expect(response.body.users).toHaveLength(1);
    expect(response.body.users[0].email).toBe('own@example.com');
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });

  test('returns users in pages of ten sorted by username', async () => {
    const agent = await createAdminAgent();
    const customerRole = await Role.findOne({ name: 'customer' });
    await User.insertMany(Array.from({ length: 10 }, (_, index) => ({
      displayName: `User ${index}`,
      username: `customer-${String(index).padStart(2, '0')}`,
      email: `customer-${index}@example.com`,
      passwordHash: 'not-used-in-this-test',
      role: customerRole._id
    })));

    const firstPage = await agent.get('/api/users?page=1&limit=10');
    const secondPage = await agent.get('/api/users?page=2&limit=10');

    expect(firstPage.status).toBe(200);
    expect(firstPage.body.users).toHaveLength(10);
    expect(firstPage.body.users.map((user) => user.username)).toEqual(
      [...firstPage.body.users.map((user) => user.username)].sort()
    );
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 11,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false
    });
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.users).toHaveLength(1);
    expect(secondPage.body.users[0].username).not.toBe(firstPage.body.users[0].username);
    expect(secondPage.body.pagination).toMatchObject({
      page: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('rejects invalid pagination values', async () => {
    const agent = await createAdminAgent();
    const invalidPage = await agent.get('/api/users?page=0');
    const invalidLimit = await agent.get('/api/users?limit=51');
    const nonIntegerPage = await agent.get('/api/users?page=1.5');

    expect(invalidPage.status).toBe(400);
    expect(invalidPage.body.errors[0].field).toBe('page');
    expect(invalidLimit.status).toBe(400);
    expect(invalidLimit.body.errors[0].field).toBe('limit');
    expect(nonIntegerPage.status).toBe(400);
  });
});

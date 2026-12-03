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
    const otherRole = await agent.get('/api/users?role=admin');
    expect(otherRole.status).toBe(200);
    expect(otherRole.body.users).toEqual([]);
    expect(otherRole.body.pagination.totalItems).toBe(0);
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

  test('filters by role and searches user name, username, or email', async () => {
    const agent = await createAdminAgent();
    const customerRole = await Role.findOne({ name: 'customer' });
    await User.create({
      displayName: 'Cherry Blossom',
      username: 'sakura-rider',
      email: 'sakura@example.com',
      passwordHash: 'not-used-in-this-test',
      role: customerRole._id
    });
    await User.create({
      displayName: 'Coastal Guest',
      username: 'coastal-guest',
      email: 'guest@coast.example',
      passwordHash: 'not-used-in-this-test',
      role: customerRole._id
    });

    const response = await agent.get('/api/users?q=SAKURA&role=customer');

    expect(response.status).toBe(200);
    expect(response.body.users).toHaveLength(1);
    expect(response.body.users[0]).toMatchObject({
      displayName: 'Cherry Blossom',
      username: 'sakura-rider',
      role: 'customer'
    });
    expect(response.body.query).toEqual({ q: 'SAKURA', role: 'customer' });
    expect(response.body.pagination.totalItems).toBe(1);

    const nameSearch = await agent.get('/api/users?q=Cherry');
    const emailSearch = await agent.get('/api/users?q=guest%40coast.example');
    const literalRegexSearch = await agent.get('/api/users?q=%5B');
    expect(nameSearch.body.users[0].displayName).toBe('Cherry Blossom');
    expect(emailSearch.body.users[0].email).toBe('guest@coast.example');
    expect(literalRegexSearch.status).toBe(200);
    expect(literalRegexSearch.body.users).toEqual([]);
  });

  test('returns an empty result for a valid search with no matches', async () => {
    const agent = await createAdminAgent();
    const response = await agent.get('/api/users?q=no-matching-user');

    expect(response.status).toBe(200);
    expect(response.body.users).toEqual([]);
    expect(response.body.pagination).toMatchObject({ totalItems: 0, totalPages: 0 });
  });

  test('rejects unsupported roles and invalid search terms', async () => {
    const agent = await createAdminAgent();
    const unsupportedRole = await agent.get('/api/users?role=superuser');
    const blankSearch = await agent.get('/api/users?q=%20%20');
    const longSearch = await agent.get(`/api/users?q=${'a'.repeat(101)}`);
    const repeatedSearch = await agent.get('/api/users?q=admin&q=customer');

    expect(unsupportedRole.status).toBe(400);
    expect(unsupportedRole.body.errors[0].field).toBe('role');
    expect(blankSearch.status).toBe(400);
    expect(longSearch.status).toBe(400);
    expect(repeatedSearch.status).toBe(400);
  });
});

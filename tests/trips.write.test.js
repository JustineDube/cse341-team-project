import bcrypt from 'bcrypt';
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

const createAdminAgent = async () => {
  const adminRole = await Role.findOne({ name: 'admin' });
  await User.create({
    displayName: 'Trip Admin',
    username: 'trip-admin',
    email: 'trip-admin@example.com',
    passwordHash: await bcrypt.hash('password123', 4),
    role: adminRole._id
  });
  const agent = request.agent(app);
  await agent.post('/login').type('form').send({
    identifier: 'trip-admin@example.com',
    password: 'password123'
  });
  return agent;
};

const createCustomerAgent = async () => {
  const agent = request.agent(app);
  await agent.post('/register').type('form').send({
    displayName: 'Trip Customer',
    username: 'trip-customer',
    email: 'trip-customer@example.com',
    password: 'password123',
    confirmPassword: 'password123'
  });
  await agent.post('/login').type('form').send({
    identifier: 'trip-customer@example.com',
    password: 'password123'
  });
  return agent;
};

const testTrip = {
  id: 'test-mountain-loop',
  name: 'Test Mountain Loop',
  description: 'A trip used for write-operation tests.',
  region: 'central',
  startStation: 'nagoya',
  endStation: 'toyama',
  duration: '3 hours',
  distance: 120,
  highlights: ['Test viewpoint'],
  bestSeason: 'summer',
  operatingMonths: [5, 6, 7, 8],
  imageUrl: '/images/routes/test-mountain-loop.png'
};

describe('Trips API write operations', () => {
  test('requires authentication to create a trip', async () => {
    const response = await request(app).post('/api/trips').send(testTrip);

    expect(response.status).toBe(401);
  });

  test('forbids a standard customer from creating a trip', async () => {
    const agent = await createCustomerAgent();
    const response = await agent.post('/api/trips').send(testTrip);

    expect(response.status).toBe(403);
  });

  test('an administrator can create a trip and the database contains it', async () => {
    const agent = await createAdminAgent();
    const response = await agent.post('/api/trips').send(testTrip);

    expect(response.status).toBe(201);
    expect(response.body.trip).toMatchObject({
      id: 'test-mountain-loop',
      name: 'Test Mountain Loop',
      region: 'central',
      bestSeason: 'summer'
    });
    const savedTrip = await getDb().collection('trips').findOne({ id: 'test-mountain-loop' });
    expect(savedTrip).toMatchObject({
      name: 'Test Mountain Loop',
      startStation: 'nagoya',
      endStation: 'toyama'
    });
  });

  test('an administrator can update a trip and the database change persists', async () => {
    await getDb().collection('trips').insertOne(testTrip);
    const agent = await createAdminAgent();
    const response = await agent.put('/api/trips/test-mountain-loop').send({
      name: 'Updated Mountain Loop',
      description: 'The route description was updated.',
      bestSeason: 'autumn'
    });

    expect(response.status).toBe(200);
    expect(response.body.trip).toMatchObject({
      id: 'test-mountain-loop',
      name: 'Updated Mountain Loop',
      description: 'The route description was updated.',
      bestSeason: 'autumn'
    });
    const savedTrip = await getDb().collection('trips').findOne({ id: 'test-mountain-loop' });
    expect(savedTrip.name).toBe('Updated Mountain Loop');
    expect(savedTrip.bestSeason).toBe('autumn');
  });

  test('an administrator can delete a trip and the database record is removed', async () => {
    await getDb().collection('trips').insertOne(testTrip);
    const agent = await createAdminAgent();
    const response = await agent.delete('/api/trips/test-mountain-loop');

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Trip deleted');
    const savedTrip = await getDb().collection('trips').findOne({ id: 'test-mountain-loop' });
    expect(savedTrip).toBeNull();
  });

  test('update and delete return 404 for an unknown trip', async () => {
    const agent = await createAdminAgent();
    const updateResponse = await agent.put('/api/trips/unknown-trip').send({ name: 'Unknown' });
    const deleteResponse = await agent.delete('/api/trips/unknown-trip');

    expect(updateResponse.status).toBe(404);
    expect(deleteResponse.status).toBe(404);
  });
});

import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

describe('Trips API pagination and filtering', () => {
  test('paginates trips and returns a final page with fewer results', async () => {
    const response = await request(app).get('/api/trips?page=2&limit=4');

    expect(response.status).toBe(200);
    expect(response.body.trips).toHaveLength(2);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      limit: 4,
      totalItems: 6,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('filters trips by region and season', async () => {
    const central = await request(app).get('/api/trips?region=central');
    const autumn = await request(app).get('/api/trips?season=autumn');
    const centralAutumn = await request(app).get('/api/trips?region=central&season=autumn');

    expect(central.status).toBe(200);
    expect(central.body.trips.map((trip) => trip.region)).toEqual(
      expect.arrayContaining(['central'])
    );
    expect(central.body.trips.every((trip) => trip.region === 'central')).toBe(true);

    expect(autumn.status).toBe(200);
    expect(autumn.body.trips.every((trip) => trip.bestSeason === 'autumn')).toBe(true);
    expect(autumn.body.pagination.totalItems).toBe(3);

    expect(centralAutumn.status).toBe(200);
    expect(centralAutumn.body.trips).toHaveLength(2);
    expect(centralAutumn.body.query).toEqual({
      q: null,
      region: 'central',
      season: 'autumn'
    });
  });

  test('searches trip names, descriptions, and ids with case-insensitive text', async () => {
    await getDb().collection('trips').insertOne({
      id: 'test-lake-route',
      name: 'Mirror Lake Scenic',
      description: 'Travel beside crystal-clear waters.',
      region: 'eastern',
      startStation: 'lake-east',
      endStation: 'lake-west',
      bestSeason: 'summer'
    });

    const nameSearch = await request(app).get('/api/trips?q=MIRROR');
    const descriptionSearch = await request(app).get('/api/trips?q=crystal-clear');
    const idSearch = await request(app).get('/api/trips?q=test-lake');

    expect(nameSearch.status).toBe(200);
    expect(nameSearch.body.trips.map((trip) => trip.id)).toContain('test-lake-route');
    expect(descriptionSearch.body.trips.map((trip) => trip.id)).toContain('test-lake-route');
    expect(idSearch.body.trips.map((trip) => trip.id)).toContain('test-lake-route');
  });

  test('returns no matches and zero-result pagination metadata', async () => {
    const response = await request(app).get('/api/trips?q=not-a-real-trip&region=unknown');

    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });

  test('rejects invalid pagination and search values', async () => {
    const invalidPage = await request(app).get('/api/trips?page=0');
    const invalidLimit = await request(app).get('/api/trips?limit=51');
    const blankSearch = await request(app).get('/api/trips?q=%20%20');

    expect(invalidPage.status).toBe(400);
    expect(invalidLimit.status).toBe(400);
    expect(blankSearch.status).toBe(400);
  });
});

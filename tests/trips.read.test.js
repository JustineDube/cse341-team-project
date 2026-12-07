import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Trips API read operations', () => {
  test('returns all seeded trips', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.trips).toBeInstanceOf(Array);
    expect(response.body.trips).toHaveLength(6);
    expect(response.body.trips).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'alpine-panorama',
          name: 'Alpine Panorama Express',
          region: 'central',
          bestSeason: 'autumn'
        })
      ])
    );
  });

  test('returns one known seeded trip with its important fields', async () => {
    const response = await request(app).get('/api/trips/coastal-breeze');

    expect(response.status).toBe(200);
    expect(response.body.trip).toMatchObject({
      id: 'coastal-breeze',
      name: 'Coastal Breeze Line',
      region: 'northern',
      startStation: 'aomori',
      endStation: 'akita',
      bestSeason: 'summer'
    });
  });

  test('returns 404 for a trip id that does not exist', async () => {
    const response = await request(app).get('/api/trips/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Trip not found' });
  });
});

import { getDb } from '../db/connect.js';

const parsePositiveInteger = (value, defaultValue) => {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getTrips = async (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1);
  const limit = parsePositiveInteger(req.query.limit, 10);
  if (page === null) {
    return res.status(400).json({ errors: [{ field: 'page', message: 'page must be a positive integer.' }] });
  }
  if (limit === null || limit > 50) {
    return res.status(400).json({ errors: [{ field: 'limit', message: 'limit must be an integer between 1 and 50.' }] });
  }

  const filter = {};
  if (req.query.region !== undefined) {
    if (typeof req.query.region !== 'string') {
      return res.status(400).json({ errors: [{ field: 'region', message: 'region must be a single string.' }] });
    }
    filter.region = req.query.region.trim();
  }
  if (req.query.season !== undefined) {
    if (typeof req.query.season !== 'string') {
      return res.status(400).json({ errors: [{ field: 'season', message: 'season must be a single string.' }] });
    }
    filter.bestSeason = req.query.season.trim();
  }
  if (req.query.q !== undefined) {
    if (typeof req.query.q !== 'string') {
      return res.status(400).json({ errors: [{ field: 'q', message: 'q must be a single string.' }] });
    }
    const searchText = req.query.q.trim();
    if (!searchText || searchText.length > 100) {
      return res.status(400).json({ errors: [{ field: 'q', message: 'q must contain between 1 and 100 characters.' }] });
    }
    const escapedSearchText = escapeRegex(searchText);
    filter.$or = ['name', 'description', 'id'].map((field) => ({
      [field]: { $regex: escapedSearchText, $options: 'i' }
    }));
  }

  try {
    const db = getDb();
    const skip = (page - 1) * limit;
    const [trips, totalItems] = await Promise.all([
      db.collection('trips').find(filter).sort({ id: 1 }).skip(skip).limit(limit).toArray(),
      db.collection('trips').countDocuments(filter)
    ]);
    return res.status(200).json({
      trips,
      query: {
        q: req.query.q?.trim() || null,
        region: req.query.region?.trim() || null,
        season: req.query.season?.trim() || null
      },
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        hasNextPage: page * limit < totalItems,
        hasPreviousPage: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching trips:', error);
    return res.status(500).json({ message: 'Unable to fetch trips' });
  }
};

export const getTripById = async (req, res) => {
  try {
    const trip = await getDb().collection('trips').findOne({ id: req.params.id });
    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    return res.status(200).json({ trip });
  } catch (error) {
    console.error('Error fetching trip:', error);
    return res.status(500).json({ message: 'Unable to fetch trip' });
  }
};

const requiredTripFields = ['id', 'name', 'region', 'startStation', 'endStation', 'bestSeason'];

export const createTrip = async (req, res) => {
  const missingFields = requiredTripFields.filter((field) =>
    typeof req.body[field] !== 'string' || req.body[field].trim() === ''
  );
  if (missingFields.length > 0) {
    return res.status(400).json({
      message: 'Missing required trip fields',
      fields: missingFields
    });
  }
  const trip = {
    id: req.body.id.trim(),
    name: req.body.name.trim(),
    description: req.body.description?.trim() || '',
    region: req.body.region.trim(),
    startStation: req.body.startStation.trim(),
    endStation: req.body.endStation.trim(),
    duration: req.body.duration?.trim() || '',
    distance: req.body.distance,
    highlights: Array.isArray(req.body.highlights) ? req.body.highlights : [],
    bestSeason: req.body.bestSeason.trim(),
    operatingMonths: Array.isArray(req.body.operatingMonths) ? req.body.operatingMonths : [],
    imageUrl: req.body.imageUrl?.trim() || ''
  };
  try {
    const trips = getDb().collection('trips');
    if (await trips.findOne({ id: trip.id })) {
      return res.status(409).json({ message: 'Trip id already exists' });
    }
    await trips.insertOne(trip);
    return res.status(201).json({ trip });
  } catch (error) {
    console.error('Error creating trip:', error);
    return res.status(500).json({ message: 'Unable to create trip' });
  }
};

export const updateTrip = async (req, res) => {
  const allowedFields = [
    'name',
    'description',
    'region',
    'startStation',
    'endStation',
    'duration',
    'distance',
    'highlights',
    'bestSeason',
    'operatingMonths',
    'imageUrl'
  ];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: 'No supported trip fields supplied' });
  }
  try {
    const result = await getDb().collection('trips').findOneAndUpdate(
      { id: req.params.id },
      { $set: updates },
      { returnDocument: 'after' }
    );
    if (!result) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    return res.status(200).json({ trip: result });
  } catch (error) {
    console.error('Error updating trip:', error);
    return res.status(500).json({ message: 'Unable to update trip' });
  }
};

export const deleteTrip = async (req, res) => {
  try {
    const result = await getDb().collection('trips').findOneAndDelete({ id: req.params.id });
    if (!result) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    return res.status(200).json({ message: 'Trip deleted', trip: result });
  } catch (error) {
    console.error('Error deleting trip:', error);
    return res.status(500).json({ message: 'Unable to delete trip' });
  }
};

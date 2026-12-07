import { getDb } from '../db/connect.js';

export const getTrips = async (req, res) => {
  try {
    const db = getDb();
    const trips = await db.collection('trips').find({}).sort({ id: 1 }).toArray();
    return res.status(200).json({ trips });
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

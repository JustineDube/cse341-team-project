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

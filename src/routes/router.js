import railTripsRouter from './trips.js';
import { trainsApi, trainsPage } from './trains.js';
import { Router } from 'express';
import { homePage, aboutPage, testErrorPage } from './index.js';
import { registerPage, loginPage, register, login, logout } from '../controllers/auth.js';
import { requirePageLogin, requirePageRole } from '../middleware/auth.js';
import { requireApiLogin } from '../middleware/auth.js';
import { requireApiRole } from '../middleware/auth.js';
import { userAdminPage, getUsers, updateUser, deleteUser } from '../controllers/users.js';
import { getTrips, getTripById, createTrip, updateTrip, deleteTrip } from '../controllers/trips.js';

const router = Router();

// Home page
router.get('/', homePage);

// About page
router.get('/about', aboutPage);

// Trains page
router.get('/trains', trainsPage);

router.get('/register', registerPage);
router.post('/register', register);
router.get('/login', loginPage);
router.post('/login', login);
router.post('/logout', logout);
router.get('/dashboard', requirePageLogin, (req, res) => {
    res.render('dashboard', { title: 'User Dashboard' });
});
router.get('/admin', requirePageRole('admin'), (req, res) => {
    res.render('admin/dashboard', { title: 'Admin Dashboard' });
});
router.get('/admin/users', requirePageLogin, userAdminPage);
/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List visible users with pagination
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, customer]
 *       - in: query
 *         name: q
 *         description: Case-insensitive partial match against display name, username, or email.
 *         schema:
 *           type: string
 *           maxLength: 100
 *     responses:
 *       200:
 *         description: Matching users, applied filters, and pagination metadata.
 *       400:
 *         description: Invalid pagination parameters.
 *       401:
 *         description: Authentication required.
 */
router.get('/api/users', requireApiLogin, getUsers);
router.put('/api/users/:id', requireApiLogin, updateUser);
router.delete('/api/users/:id', requireApiLogin, deleteUser);

// Trips API
router.get('/api/trips', getTrips);
router.get('/api/trips/:id', getTripById);
router.post('/api/trips', requireApiRole('admin'), createTrip);
router.put('/api/trips/:id', requireApiRole('admin'), updateTrip);
router.delete('/api/trips/:id', requireApiRole('admin'), deleteTrip);

// Trains API
router.get('/api/trains', trainsApi);

// Rail trips
router.use('/trips', railTripsRouter);

// Test 500 error page
router.get('/500', testErrorPage);

export default router;
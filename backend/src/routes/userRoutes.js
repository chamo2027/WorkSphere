import express from 'express';
import {
  getProfile,
  listUsers,
  updateProfile,
  updateUserRole,
} from '../controllers/userController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/', listUsers);
router.put('/:id/role', authorize('Administrator'), updateUserRole);

export default router;

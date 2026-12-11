import express from 'express';
import {
  getNotifications,
  markAllAsRead,
  markAsRead,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id', markAsRead);

export default router;

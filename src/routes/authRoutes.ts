import express, { Router } from 'express';
import authController from '../controllers/authController';
import authMiddleware from '../middleware/authMiddleware';

const router: Router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', authMiddleware, authController.getMe);

export default router;

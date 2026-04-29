import express, { Router } from 'express';
import groupController from '../controllers/groupController';
import authMiddleware from '../middleware/authMiddleware';

const router: Router = express.Router();

router.post('/', authMiddleware, groupController.createGroup);
router.get('/', authMiddleware, groupController.getGroups);
router.get('/:id', authMiddleware, groupController.getGroupById);
router.put('/:id', authMiddleware, groupController.updateGroup);
router.delete('/:id', authMiddleware, groupController.deleteGroup);
router.post('/add-user', authMiddleware, groupController.addUserToGroup);
router.post('/remove-user', authMiddleware, groupController.removeUserFromGroup);

export default router;

import express, { Router } from 'express';
import companyController from '../controllers/companyController';
import authMiddleware from '../middleware/authMiddleware';

const router: Router = express.Router();

router.post('/', authMiddleware, companyController.createCompany);
router.get('/', authMiddleware, companyController.getCompanies);
router.get('/:id', authMiddleware, companyController.getCompanyById);
router.put('/:id', authMiddleware, companyController.updateCompany);
router.delete('/:id', authMiddleware, companyController.deleteCompany);

export default router;

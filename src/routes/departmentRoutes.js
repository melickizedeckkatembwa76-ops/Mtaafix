import { Router } from 'express';
import {
  getAllDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
} from '../controllers/departmentController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validationMiddleware.js';
import { createDepartmentSchema, updateDepartmentSchema } from '../validators/departmentValidators.js';

const router = Router();

router.get('/', getAllDepartments);
router.get('/:id', getDepartmentById);

router.post('/', authenticate, requireAdmin, validate(createDepartmentSchema), createDepartment);
router.patch('/:id', authenticate, requireAdmin, validate(updateDepartmentSchema), updateDepartment);
router.delete('/:id', authenticate, requireAdmin, deleteDepartment);

export default router;

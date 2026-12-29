import { Department } from '../models/Department.js';
import { logAuditTrail } from '../middleware/auditLoggerMiddleware.js';
import { ApiResponse } from '../utils/apiResponse.js';

export async function getAllDepartments(req, res, next) {
  try {
    const { region, incidentType, includeInactive } = req.query;
    const query = {};

    if (!includeInactive || req.user?.role !== 'ADMIN') {
      query.isActive = true;
    }

    if (incidentType) {
      query.incidentTypes = { $in: [incidentType] };
    }

    if (region) {
      query.$or = [
        { regions: { $in: ['ALL', 'All', 'all', region] } },
        { regions: { $size: 0 } }
      ];
    }

    const departments = await Department.find(query).sort({ name: 1 }).lean();

    return ApiResponse.success(res, 200, 'Departments retrieved successfully', {
      count: departments.length,
      departments
    });
  } catch (error) {
    next(error);
  }
}

export async function getDepartmentById(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return ApiResponse.error(res, 404, 'Department not found');
    }
    return ApiResponse.success(res, 200, 'Department details retrieved', { department });
  } catch (error) {
    next(error);
  }
}

export async function createDepartment(req, res, next) {
  try {
    const { name, departmentCode, description, incidentTypes, regions, contactPhone, contactEmail, isActive } = req.body;

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

    const existingCode = await Department.findOne({ departmentCode: departmentCode.toUpperCase() });
    if (existingCode) {
      return ApiResponse.error(res, 409, `Department code "${departmentCode}" already in use`);
    }

    const department = await Department.create({
      name,
      slug,
      departmentCode: departmentCode.toUpperCase(),
      description,
      incidentTypes,
      regions: regions || ['ALL'],
      contactPhone,
      contactEmail,
      isActive: isActive !== undefined ? isActive : true
    });

    await logAuditTrail({
      actorId: req.user._id,
      action: 'DEPARTMENT_CREATED',
      entityType: 'Department',
      entityId: department._id,
      metadata: { name: department.name, code: department.departmentCode },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 201, 'Department created successfully', { department });
  } catch (error) {
    next(error);
  }
}

export async function updateDepartment(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return ApiResponse.error(res, 404, 'Department not found');
    }

    const updates = req.body;
    if (updates.name && updates.name !== department.name) {
      updates.slug = updates.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    }

    Object.assign(department, updates);
    await department.save();

    await logAuditTrail({
      actorId: req.user._id,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'Department',
      entityId: department._id,
      metadata: updates,
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, 'Department updated successfully', { department });
  } catch (error) {
    next(error);
  }
}

export async function deleteDepartment(req, res, next) {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return ApiResponse.error(res, 404, 'Department not found');
    }

    // Soft delete by deactivating
    department.isActive = false;
    await department.save();

    await logAuditTrail({
      actorId: req.user._id,
      action: 'DEPARTMENT_DEACTIVATED',
      entityType: 'Department',
      entityId: department._id,
      metadata: { name: department.name },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, 'Department deactivated successfully', { department });
  } catch (error) {
    next(error);
  }
}

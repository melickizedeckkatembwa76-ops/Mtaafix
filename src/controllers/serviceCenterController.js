import { ServiceCenter } from '../models/ServiceCenter.js';
import { NearbyServiceCenterService } from '../services/NearbyServiceCenterService.js';
import { logAuditTrail } from '../middleware/auditLoggerMiddleware.js';
import { ApiResponse } from '../utils/apiResponse.js';

export async function getAllServiceCenters(req, res, next) {
  try {
    const { region, district, departmentId, centerType, isVerified, page = 1, limit = 20 } = req.query;
    const query = { isActive: true };

    if (region) query.region = new RegExp(`^${region}$`, 'i');
    if (district) query.district = new RegExp(`^${district}$`, 'i');
    if (departmentId) query.departmentId = departmentId;
    if (centerType) query.centerType = centerType;
    if (isVerified !== undefined) query.isVerified = isVerified === 'true';

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const [centers, total] = await Promise.all([
      ServiceCenter.find(query)
        .populate('departmentId', 'name slug departmentCode')
        .sort({ region: 1, district: 1, name: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      ServiceCenter.countDocuments(query)
    ]);

    return ApiResponse.success(
      res,
      200,
      'Service centers retrieved successfully',
      { serviceCenters: centers },
      {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    );
  } catch (error) {
    next(error);
  }
}

export async function getServiceCenterById(req, res, next) {
  try {
    const center = await ServiceCenter.findById(req.params.id).populate('departmentId');
    if (!center) {
      return ApiResponse.error(res, 404, 'Service center not found');
    }
    return ApiResponse.success(res, 200, 'Service center details retrieved', { serviceCenter: center });
  } catch (error) {
    next(error);
  }
}

export async function getNearbyServiceCenters(req, res, next) {
  try {
    const latitude = parseFloat(req.query.latitude);
    const longitude = parseFloat(req.query.longitude);
    const departmentId = req.query.departmentId || null;
    const centerType = req.query.centerType || null;
    const maxDistanceMeters = parseFloat(req.query.maxDistanceMeters) || 50000;
    const limit = parseInt(req.query.limit, 10) || 5;

    if (isNaN(latitude) || isNaN(longitude)) {
      return ApiResponse.error(res, 400, 'Latitude and longitude query parameters are required numeric values');
    }

    const centers = await NearbyServiceCenterService.findNearbyCenters(longitude, latitude, {
      departmentIds: departmentId ? [departmentId] : null,
      centerType,
      maxDistanceMeters,
      limit,
      withRouting: true
    });

    return ApiResponse.success(res, 200, `Found ${centers.length} nearby verified center(s)`, {
      count: centers.length,
      serviceCenters: centers
    });
  } catch (error) {
    next(error);
  }
}

export async function createServiceCenter(req, res, next) {
  try {
    const {
      name,
      departmentId,
      centerType,
      region,
      district,
      ward,
      address,
      phoneNumber,
      email,
      longitude,
      latitude,
      coverageRegions,
      operatingHours,
      isVerified,
      isActive
    } = req.body;

    const center = await ServiceCenter.create({
      name,
      departmentId,
      centerType,
      region,
      district,
      ward: ward || null,
      address: address || null,
      phoneNumber: phoneNumber || null,
      email: email || null,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      },
      coverageRegions: coverageRegions || [region],
      operatingHours: operatingHours || '24/7',
      isVerified: isVerified !== undefined ? isVerified : false,
      isActive: isActive !== undefined ? isActive : true,
      createdBy: req.user._id
    });

    await logAuditTrail({
      actorId: req.user._id,
      action: 'SERVICE_CENTER_CREATED',
      entityType: 'ServiceCenter',
      entityId: center._id,
      metadata: { name: center.name, region: center.region, district: center.district },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 201, 'Service center created successfully', { serviceCenter: center });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceCenter(req, res, next) {
  try {
    const center = await ServiceCenter.findById(req.params.id);
    if (!center) {
      return ApiResponse.error(res, 404, 'Service center not found');
    }

    const { longitude, latitude, ...rest } = req.body;
    Object.assign(center, rest);

    if (longitude !== undefined && latitude !== undefined) {
      center.location = {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      };
    }

    await center.save();

    await logAuditTrail({
      actorId: req.user._id,
      action: 'SERVICE_CENTER_UPDATED',
      entityType: 'ServiceCenter',
      entityId: center._id,
      metadata: req.body,
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, 'Service center updated successfully', { serviceCenter: center });
  } catch (error) {
    next(error);
  }
}

export async function verifyServiceCenter(req, res, next) {
  try {
    const center = await ServiceCenter.findById(req.params.id);
    if (!center) {
      return ApiResponse.error(res, 404, 'Service center not found');
    }

    const { isVerified = true } = req.body;
    center.isVerified = isVerified;
    await center.save();

    await logAuditTrail({
      actorId: req.user._id,
      action: isVerified ? 'SERVICE_CENTER_VERIFIED' : 'SERVICE_CENTER_UNVERIFIED',
      entityType: 'ServiceCenter',
      entityId: center._id,
      metadata: { isVerified },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, `Service center verification status set to ${isVerified}`, {
      serviceCenter: center
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteServiceCenter(req, res, next) {
  try {
    const center = await ServiceCenter.findById(req.params.id);
    if (!center) {
      return ApiResponse.error(res, 404, 'Service center not found');
    }

    center.isActive = false;
    await center.save();

    await logAuditTrail({
      actorId: req.user._id,
      action: 'SERVICE_CENTER_DEACTIVATED',
      entityType: 'ServiceCenter',
      entityId: center._id,
      metadata: { name: center.name },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, 'Service center deactivated successfully', { serviceCenter: center });
  } catch (error) {
    next(error);
  }
}

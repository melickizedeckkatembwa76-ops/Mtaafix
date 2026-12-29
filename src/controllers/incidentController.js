import { Incident } from '../models/Incident.js';
import { Department } from '../models/Department.js';
import { Response } from '../models/Response.js';
import { GeolocationService } from '../services/GeolocationService.js';
import { IncidentClassificationService } from '../services/IncidentClassificationService.js';
import { MediaService } from '../services/MediaService.js';
import { NotificationService } from '../services/NotificationService.js';
import { generateTrackingNumber } from '../utils/trackingNumberGenerator.js';
import { logAuditTrail } from '../middleware/auditLoggerMiddleware.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';

/**
 * Report a new incident
 */
export async function createIncident(req, res, next) {
  try {
    const {
      incidentType,
      title,
      description,
      priority = 'MEDIUM',
      latitude,
      longitude,
      reporterLatitude,
      reporterLongitude,
      selectedTargetLocation: rawSelectedTarget,
      locationDetails,
      landmark,
      region: inputRegion,
      district: inputDistrict,
      ward: inputWard
    } = req.body;

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    // 1. Reverse geocoding for administrative area detection
    let detectedRegion = inputRegion || null;
    let detectedDistrict = inputDistrict || null;
    let detectedWard = inputWard || null;

    try {
      const geoInfo = await GeolocationService.reverseGeocode(lat, lon);
      if (geoInfo && geoInfo.isGeocoded) {
        if (!detectedRegion && geoInfo.region) detectedRegion = geoInfo.region;
        if (!detectedDistrict && geoInfo.district) detectedDistrict = geoInfo.district;
        if (!detectedWard && (geoInfo.ward || geoInfo.suburb)) detectedWard = geoInfo.ward || geoInfo.suburb;
      }
    } catch (geoErr) {
      logger.warn(`[Incident] Geocode fallback: ${geoErr.message}`);
    }

    // 2. Classify incident & find responsible departments & nearest service centers
    const classification = await IncidentClassificationService.classifyAndRecommend(
      incidentType,
      { longitude: lon, latitude: lat, region: detectedRegion }
    );

    // 3. Process media files (if any uploaded)
    const evidenceList = [];
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        if (file.mimetype.startsWith('image/')) {
          const processed = await MediaService.processImage(file);
          evidenceList.push({
            filename: processed.filename,
            originalName: file.originalname,
            mimeType: processed.mimeType,
            size: processed.size,
            path: processed.path,
            mediaType: 'image',
            processed: true
          });
        } else if (file.mimetype.startsWith('video/')) {
          const videoInfo = MediaService.processVideo(file);
          evidenceList.push({
            filename: videoInfo.filename,
            originalName: file.originalname,
            mimeType: videoInfo.mimeType,
            size: videoInfo.size,
            path: videoInfo.path,
            mediaType: 'video',
            processed: false
          });
        }
      }
    }

    // 4. Generate unique tracking number (MTF-YYYY-XXXXXX)
    const trackingNumber = await generateTrackingNumber();

    // 5. Structure separate reporter location (never overwrite with searched target)
    let reporterGeoPoint = null;
    if (
      reporterLatitude !== undefined &&
      reporterLongitude !== undefined &&
      reporterLatitude !== null &&
      reporterLongitude !== null &&
      reporterLatitude !== '' &&
      reporterLongitude !== '' &&
      Number.isFinite(parseFloat(reporterLatitude)) &&
      Number.isFinite(parseFloat(reporterLongitude))
    ) {
      reporterGeoPoint = {
        type: 'Point',
        coordinates: [parseFloat(reporterLongitude), parseFloat(reporterLatitude)]
      };
    }

    // Parse optional selectedTargetLocation metadata
    let parsedTarget = undefined;
    if (rawSelectedTarget) {
      try {
        const obj = typeof rawSelectedTarget === 'string' ? JSON.parse(rawSelectedTarget) : rawSelectedTarget;
        if (obj && obj.name && Number.isFinite(Number(obj.latitude)) && Number.isFinite(Number(obj.longitude))) {
          parsedTarget = {
            name: String(obj.name),
            category: obj.category || null,
            externalId: obj.externalId || null,
            landmarkId: obj.landmarkId && /^[0-9a-fA-F]{24}$/.test(String(obj.landmarkId)) ? obj.landmarkId : null,
            source: obj.source || null,
            isVerified: Boolean(obj.isVerified),
            location: {
              type: 'Point',
              coordinates: [Number(obj.longitude), Number(obj.latitude)]
            }
          };
        }
      } catch {
        parsedTarget = undefined;
      }
    }

    const nearest = classification.nearestCenter;
    const sourceLabel = parsedTarget?.name || landmark || [detectedWard, detectedDistrict, detectedRegion].filter(Boolean).join(', ') || 'Incident Location';
    const destCenterDoc = nearest?.serviceCenter || null;
    const destCoords = destCenterDoc?.location?.coordinates;
    const dispatchRoute = nearest && Array.isArray(destCoords) && destCoords.length === 2
      ? {
          source: { label: sourceLabel, lat: lon === undefined ? null : lat, lng: lon },
          destination: {
            label: destCenterDoc.name || 'Service Center',
            lat: Number(destCoords[1]),
            lng: Number(destCoords[0])
          },
          distanceMeters: nearest.distanceMeters ?? nearest.roadDistanceMeters ?? null,
          distanceKm: nearest.distanceKm ?? nearest.roadDistanceKm ?? null,
          durationSeconds: nearest.durationSeconds ?? nearest.estimatedTravelTimeSeconds ?? null,
          etaMinutes: nearest.etaMinutes ?? null,
          geometry: nearest.geometry ?? nearest.routeGeometry ?? null,
          steps: Array.isArray(nearest.steps) ? nearest.steps : [],
          provider: nearest.provider || nearest.distanceSource || 'NONE',
          isApproximate: Boolean(nearest.isApproximate),
          routingError: nearest.routingError || null,
          googleMapsUrl: nearest.googleMapsUrl || null
        }
      : undefined;

    // 6. Create incident document
    const incident = await Incident.create({
      trackingNumber,
      reporterId: req.user._id,
      incidentType,
      title,
      description,
      priority,
      status: 'PENDING',
      reporterLocation: reporterGeoPoint,
      incidentLocation: {
        type: 'Point',
        coordinates: [lon, lat]
      },
      selectedTargetLocation: parsedTarget,
      locationDetails: locationDetails || '',
      region: detectedRegion,
      district: detectedDistrict,
      ward: detectedWard,
      landmark: landmark || null,
      evidence: evidenceList,
      assignedDepartments: classification.departments.map(d => d._id),
      recommendedServiceCenters: classification.recommendations,
      nearestServiceCenter: destCenterDoc ? destCenterDoc._id : null,
      distanceMeters: nearest ? nearest.directDistanceMeters : null,
      roadDistanceMeters: nearest ? nearest.roadDistanceMeters : null,
      estimatedTravelTimeSeconds: nearest ? nearest.estimatedTravelTimeSeconds : null,
      dispatchRoute,
      assignmentNotes: classification.notes,
      submittedAt: new Date()
    });

    // 7. Trigger real-time notifications for admins
    await NotificationService.notifyNewIncident(incident);

    // Populate for response
    await incident.populate('assignedDepartments', 'name departmentCode contactPhone contactEmail');
    if (incident.nearestServiceCenter) {
      await incident.populate('nearestServiceCenter', 'name centerType phoneNumber address location');
    }

    return ApiResponse.success(res, 201, 'Incident reported successfully', {
      incident
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get incidents list with filtering, searching, and pagination
 */
export async function getIncidents(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      incidentType,
      status,
      priority,
      region,
      district,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = {};

    // Citizens can only list their own reports unless they are Admin
    if (req.user.role !== 'ADMIN') {
      query.reporterId = req.user._id;
    }

    if (incidentType) query.incidentType = incidentType;
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (region) query.region = new RegExp(`^${region}$`, 'i');
    if (district) query.district = new RegExp(`^${district}$`, 'i');

    if (search) {
      query.$or = [
        { trackingNumber: new RegExp(search, 'i') },
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [incidents, total] = await Promise.all([
      Incident.find(query)
        .populate('reporterId', 'fullName username email phoneNumber')
        .populate('assignedDepartments', 'name departmentCode')
        .populate('nearestServiceCenter', 'name centerType address phoneNumber location')
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Incident.countDocuments(query)
    ]);

    return ApiResponse.success(
      res,
      200,
      'Incidents retrieved successfully',
      { incidents },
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

/**
 * Get incidents submitted by the authenticated citizen
 */
export async function getMyReports(req, res, next) {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const query = { reporterId: req.user._id };

    if (status) query.status = status;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [incidents, total] = await Promise.all([
      Incident.find(query)
        .populate('assignedDepartments', 'name departmentCode contactPhone')
        .populate('nearestServiceCenter', 'name centerType address phoneNumber location')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Incident.countDocuments(query)
    ]);

    return ApiResponse.success(
      res,
      200,
      'My reports retrieved successfully',
      { incidents },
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

/**
 * Get incident details by MongoDB ID
 */
export async function getIncidentById(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate('reporterId', 'fullName username email phoneNumber')
      .populate('assignedDepartments')
      .populate('nearestServiceCenter');

    if (!incident) {
      return ApiResponse.error(res, 404, 'Incident not found');
    }

    // Check ownership: citizens can only view their own reports
    if (req.user.role !== 'ADMIN' && incident.reporterId._id.toString() !== req.user._id.toString()) {
      return ApiResponse.error(res, 403, 'Access denied. You do not have permission to view this report.');
    }

    // Fetch official responses linked to this incident
    const responses = await Response.find({ incidentId: incident._id })
      .populate('adminId', 'fullName username')
      .sort({ createdAt: 1 })
      .lean();

    return ApiResponse.success(res, 200, 'Incident retrieved successfully', {
      incident,
      responses
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get incident by public tracking number (e.g. MTF-2026-000001)
 */
export async function getIncidentByTracking(req, res, next) {
  try {
    const trackingNumber = req.params.trackingNumber.toUpperCase().trim();
    const incident = await Incident.findOne({ trackingNumber })
      .populate('assignedDepartments', 'name departmentCode contactPhone')
      .populate('nearestServiceCenter', 'name centerType address');

    if (!incident) {
      return ApiResponse.error(res, 404, `Incident with tracking number ${trackingNumber} not found`);
    }

    // If authenticated user is citizen and not owner, restrict sensitive details
    const isOwnerOrAdmin =
      req.user &&
      (req.user.role === 'ADMIN' || incident.reporterId.toString() === req.user._id.toString());

    if (!isOwnerOrAdmin) {
      // Return safe public tracking summary
      return ApiResponse.success(res, 200, 'Tracking summary retrieved', {
        trackingNumber: incident.trackingNumber,
        incidentType: incident.incidentType,
        title: incident.title,
        status: incident.status,
        priority: incident.priority,
        region: incident.region,
        district: incident.district,
        assignedDepartments: incident.assignedDepartments,
        submittedAt: incident.submittedAt,
        resolvedAt: incident.resolvedAt
      });
    }

    const responses = await Response.find({ incidentId: incident._id })
      .populate('adminId', 'fullName username')
      .sort({ createdAt: 1 })
      .lean();

    return ApiResponse.success(res, 200, 'Incident details retrieved', {
      incident,
      responses
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update incident status (Admin only)
 */
export async function updateIncidentStatus(req, res, next) {
  try {
    const { status, message } = req.body;
    const incident = await Incident.findById(req.params.id);

    if (!incident) {
      return ApiResponse.error(res, 404, 'Incident not found');
    }

    const previousStatus = incident.status;
    incident.status = status;

    if (status === 'RESOLVED' && !incident.resolvedAt) {
      incident.resolvedAt = new Date();
    } else if (status !== 'RESOLVED') {
      incident.resolvedAt = null;
    }

    await incident.save();

    // Record response entry for status audit
    const responseMsg = message || `Incident status updated from ${previousStatus} to ${status}`;
    const response = await Response.create({
      incidentId: incident._id,
      adminId: req.user._id,
      message: responseMsg,
      responseType: 'STATUS_UPDATE',
      previousStatus,
      newStatus: status
    });

    // Notify citizen & administrators via Socket.IO
    await NotificationService.notifyStatusChange(incident, previousStatus, status, responseMsg);

    // Audit log
    await logAuditTrail({
      actorId: req.user._id,
      action: 'INCIDENT_STATUS_CHANGE',
      entityType: 'Incident',
      entityId: incident._id,
      metadata: { previousStatus, newStatus: status, message: responseMsg },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, `Incident status updated to ${status}`, {
      incident,
      response
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Reassign departments to an incident (Admin only)
 */
export async function assignDepartments(req, res, next) {
  try {
    const { departmentIds, assignmentNotes } = req.body;
    const incident = await Incident.findById(req.params.id);

    if (!incident) {
      return ApiResponse.error(res, 404, 'Incident not found');
    }

    const departments = await Department.find({ _id: { $in: departmentIds } });
    if (departments.length === 0) {
      return ApiResponse.error(res, 400, 'None of the provided department IDs are valid');
    }

    incident.assignedDepartments = departments.map(d => d._id);
    if (assignmentNotes) {
      incident.assignmentNotes = assignmentNotes;
    }

    await incident.save();

    const deptNames = departments.map(d => d.name);
    await NotificationService.notifyDepartmentAssigned(incident, deptNames);

    await logAuditTrail({
      actorId: req.user._id,
      action: 'INCIDENT_DEPARTMENT_ASSIGNED',
      entityType: 'Incident',
      entityId: incident._id,
      metadata: { assignedDepartments: deptNames, notes: assignmentNotes },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, 'Incident departments successfully updated', {
      incident
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete an incident (Admin only - especially resolved or outdated incidents)
 */
export async function deleteIncident(req, res, next) {
  try {
    const { id } = req.params;
    const incident = await Incident.findById(id);

    if (!incident) {
      return ApiResponse.error(res, 404, 'Ripoti ya tukio haikupatikana');
    }

    const trackingNumber = incident.trackingNumber;
    const title = incident.title;
    const status = incident.status;

    // Delete associated responses
    await Response.deleteMany({ incidentId: id }).catch(err => {
      logger.warn(`Failed to clean up responses for incident ${id}: ${err.message}`);
    });

    // Delete the incident document
    await Incident.findByIdAndDelete(id);

    await logAuditTrail({
      actorId: req.user._id,
      action: 'INCIDENT_DELETED',
      entityType: 'Incident',
      entityId: id,
      metadata: { trackingNumber, title, status },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 200, `Ripoti #${trackingNumber} imefutwa kikamilifu`, {
      deletedId: id,
      trackingNumber
    });
  } catch (error) {
    next(error);
  }
}

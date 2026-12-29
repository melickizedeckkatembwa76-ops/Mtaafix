import { Department } from '../models/Department.js';
import { NearbyServiceCenterService } from './NearbyServiceCenterService.js';
import { logger } from '../utils/logger.js';

export class IncidentClassificationService {
  /**
   * Classify an incident: find responsible departments and recommend the nearest service center for each.
   *
   * @param {string} incidentType - The category of incident
   * @param {Object} location - { longitude: number, latitude: number, region?: string }
   * @returns {Promise<{
   *   departments: Array,
   *   recommendations: Array,
   *   nearestCenter: Object|null,
   *   notes: string
   * }>}
   */
  static async classifyAndRecommend(incidentType, location) {
    const { longitude, latitude, region = null } = location;

    // 1. Build query for departments matching incidentType
    const deptQuery = {
      isActive: true,
      incidentTypes: { $in: [incidentType] }
    };

    // If region is identified, consider region-specific coverage or nationwide ('ALL')
    if (region) {
      deptQuery.$or = [
        { regions: { $in: ['ALL', 'All', 'all', region] } },
        { regions: { $size: 0 } } // empty means unrestricted/nationwide
      ];
    }

    let matchingDepartments = await Department.find(deptQuery).lean();

    // Fallback: If no region-specific department found but departments exist for this type, query nationwide
    if (matchingDepartments.length === 0 && region) {
      matchingDepartments = await Department.find({
        isActive: true,
        incidentTypes: { $in: [incidentType] }
      }).lean();
    }

    if (matchingDepartments.length === 0) {
      logger.warn(`[IncidentClassificationService] No active department found for incident type: ${incidentType}`);
      return {
        departments: [],
        recommendations: [],
        nearestCenter: null,
        notes: `No active department registered for category "${incidentType}"`
      };
    }

    const deptIds = matchingDepartments.map(d => d._id);

    // 2. Query verified service centers for each matching department
    const recommendations = [];
    let overallNearest = null;
    let minDistance = Infinity;

    for (const dept of matchingDepartments) {
      const nearest = await NearbyServiceCenterService.findNearestForDepartment(
        longitude,
        latitude,
        dept._id,
        true // attempt routing
      );

      if (nearest) {
        const directDist = nearest.directDistanceMeters;
        const roadDist = nearest.roadDistanceMeters;
        const effectiveDist = roadDist !== null ? roadDist : directDist;

        recommendations.push({
          serviceCenterId: nearest.serviceCenter._id,
          name: nearest.serviceCenter.name,
          departmentName: dept.name,
          centerType: nearest.serviceCenter.centerType,
          directDistanceMeters: nearest.directDistanceMeters,
          directDistanceKm: nearest.directDistanceKm,
          roadDistanceMeters: nearest.roadDistanceMeters,
          roadDistanceKm: nearest.roadDistanceKm,
          estimatedTravelTimeSeconds: nearest.estimatedTravelTimeSeconds,
          distanceSource: nearest.distanceSource
        });

        if (effectiveDist < minDistance) {
          minDistance = effectiveDist;
          overallNearest = nearest;
        }
      }
    }

    const notes = recommendations.length > 0
      ? `Assigned to ${matchingDepartments.map(d => d.name).join(', ')}. Nearest dispatch center: ${overallNearest?.serviceCenter?.name || 'N/A'}`
      : `Assigned to ${matchingDepartments.map(d => d.name).join(', ')}. No verified physical service center found within radius.`;

    return {
      departments: matchingDepartments,
      recommendations,
      nearestCenter: overallNearest,
      notes
    };
  }
}

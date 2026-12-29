import { ServiceCenter } from '../models/ServiceCenter.js';
import { RoutingService } from './RoutingService.js';
import { calculateHaversineDistance } from '../utils/distanceCalculator.js';
import { logger } from '../utils/logger.js';

export class NearbyServiceCenterService {
  /**
   * Find verified active service centers near a location using geospatial queries
   *
   * @param {number} longitude
   * @param {number} latitude
   * @param {Object} options
   * @param {string|string[]} [options.departmentIds] - Optional department ID or array of department IDs
   * @param {string} [options.centerType] - Optional center type filter
   * @param {number} [options.maxDistanceMeters=50000] - Search radius (default 50km)
   * @param {number} [options.limit=5] - Maximum records to return
   * @param {boolean} [options.withRouting=true] - Whether to attempt OSRM road distance
   */
  static async findNearbyCenters(longitude, latitude, options = {}) {
    const {
      departmentIds = null,
      centerType = null,
      maxDistanceMeters = 50000,
      limit = 5,
      withRouting = true
    } = options;

    const query = {
      isActive: true,
      isVerified: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude]
          },
          $maxDistance: maxDistanceMeters
        }
      }
    };

    if (departmentIds) {
      if (Array.isArray(departmentIds)) {
        query.departmentId = { $in: departmentIds };
      } else {
        query.departmentId = departmentIds;
      }
    }

    if (centerType) {
      query.centerType = centerType;
    }

    const centers = await ServiceCenter.find(query)
      .populate('departmentId', 'name slug departmentCode contactPhone')
      .limit(limit)
      .lean();

    if (!centers || centers.length === 0) {
      return [];
    }

    // Process distances for each center
    const results = await Promise.all(
      centers.map(async (center) => {
        const centerLon = center.location.coordinates[0];
        const centerLat = center.location.coordinates[1];

        let routing = null;
        if (withRouting) {
          routing = await RoutingService.calculateDistanceAndRouting(
            latitude,
            longitude,
            centerLat,
            centerLon,
            { sourceLabel: options.sourceLabel || 'Incident Location', destinationLabel: center.name || 'Service Center' }
          );
        } else {
          const direct = calculateHaversineDistance(latitude, longitude, centerLat, centerLon);
          routing = {
            source: { label: options.sourceLabel || 'Incident Location', lat: latitude, lng: longitude },
            destination: { label: center.name || 'Service Center', lat: centerLat, lng: centerLon },
            distanceMeters: null,
            distanceKm: null,
            durationSeconds: null,
            etaMinutes: null,
            geometry: null,
            steps: [],
            provider: 'NONE',
            distanceSource: 'UNAVAILABLE',
            isApproximate: true,
            routingError: 'Routing skipped',
            directDistanceMeters: direct.directDistanceMeters,
            directDistanceKm: direct.directDistanceKm,
            roadDistanceMeters: null,
            roadDistanceKm: null,
            estimatedTravelTimeSeconds: null,
            routeGeometry: null,
            routingNote: 'Routing skipped (straight-line reference only)'
          };
        }

        return {
          serviceCenter: center,
          ...routing
        };
      })
    );

    // Sort primarily by road distance if available, otherwise by direct distance
    results.sort((a, b) => {
      const distA = a.roadDistanceMeters || a.directDistanceMeters;
      const distB = b.roadDistanceMeters || b.directDistanceMeters;
      return distA - distB;
    });

    return results;
  }

  /**
   * Find the single nearest verified service center for a given department
   */
  static async findNearestForDepartment(longitude, latitude, departmentId, withRouting = true) {
    const nearby = await this.findNearbyCenters(longitude, latitude, {
      departmentIds: [departmentId],
      limit: 1,
      withRouting
    });

    return nearby.length > 0 ? nearby[0] : null;
  }
}

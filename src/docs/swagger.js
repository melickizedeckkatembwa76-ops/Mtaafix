import swaggerJsdoc from 'swagger-jsdoc';
import { env } from '../config/environment.js';

const swaggerDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'MTAAFIX Backend REST API',
    version: '1.0.0',
    description: `
**MTAAFIX – Smart Community Infrastructure & Public Service Reporting System**

This backend API empowers citizens across Tanzania to report community emergencies, municipal breakdowns, public safety incidents, and utility disruptions. The system dynamically classifies reports, identifies responsible authorities, and utilizes MongoDB geospatial calculations and OSRM road routing to recommend the nearest physical service centers.

### Key Capabilities:
- **JWT Authentication & RBAC**: Citizen and Administrator roles with protected routes.
- **Geocoding & Location Hierarchy**: Integrated OpenStreetMap Nominatim reverse geocoding.
- **Geospatial Proximity**: MongoDB 2dsphere indexing ($near, $geoNear) and Haversine calculations.
- **Road Distance & Travel Time**: OSRM routing engine integration with graceful offline fallback.
- **Media Evidence Handling**: Multer file uploads with Sharp optimization (images) and video support.
- **Real-Time WebSockets**: Socket.IO event broadcasting for instant incident escalation and status alerts.
    `,
    contact: {
      name: 'MTAAFIX Engineering Team',
      email: 'support@mtaafix.local'
    }
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}/api/v1`,
      description: 'Local Development Server (API v1)'
    }
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT Bearer token obtained from /auth/login or /auth/admin/login'
      }
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: { type: 'object' },
            example: [{ field: 'latitude', message: 'Latitude must be between -90 and 90' }]
          }
        }
      },
      SuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
          meta: { type: 'object' }
        }
      },
      GeoPoint: {
        type: 'object',
        properties: {
          type: { type: 'string', example: 'Point' },
          coordinates: {
            type: 'array',
            items: { type: 'number' },
            example: [39.2083, -6.7885],
            description: '[longitude, latitude]'
          }
        }
      },
      Incident: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66a1234567890abcdef12345' },
          trackingNumber: { type: 'string', example: 'MTF-2026-000001' },
          reporterId: { type: 'string', example: '66a1234567890abcdef12344' },
          incidentType: {
            type: 'string',
            enum: ['FIRE', 'VIOLENCE', 'THEFT', 'WATER_LEAKAGE', 'WASTE_MANAGEMENT', 'ROAD_ACCIDENT', 'MEDICAL_EMERGENCY', 'DAMAGED_INFRASTRUCTURE', 'OTHER'],
            example: 'WATER_LEAKAGE'
          },
          title: { type: 'string', example: 'Major burst pipe flooding residential access road' },
          description: { type: 'string', example: 'A main distribution line broke near the intersection with heavy water loss.' },
          priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], example: 'HIGH' },
          status: { type: 'string', enum: ['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'], example: 'PENDING' },
          incidentLocation: { $ref: '#/components/schemas/GeoPoint' },
          reporterLocation: { $ref: '#/components/schemas/GeoPoint' },
          region: { type: 'string', example: 'Dar es Salaam' },
          district: { type: 'string', example: 'Ubungo' },
          ward: { type: 'string', example: 'Mabibo' },
          landmark: { type: 'string', example: 'Near Mabibo Hostel Gate' },
          distanceMeters: { type: 'number', example: 1250 },
          roadDistanceMeters: { type: 'number', example: 1780 },
          estimatedTravelTimeSeconds: { type: 'number', example: 240 },
          submittedAt: { type: 'string', format: 'date-time' }
        }
      }
    }
  },
  paths: {
    '/health': {
      get: {
        summary: 'Backend Health Check & Database Status',
        description: 'Returns real-time health metrics including local MongoDB connection status and operational subsystems.',
        tags: ['Health'],
        responses: {
          200: {
            description: 'System healthy and database connected',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } }
          },
          503: { description: 'Database disconnected or degraded service' }
        }
      }
    },
    '/auth/register': {
      post: {
        summary: 'Register a Citizen Account',
        description: 'Creates a new citizen profile. Rate-limited and validated via Zod. Automatically prevents administrator role escalation.',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'username', 'email', 'password'],
                properties: {
                  fullName: { type: 'string', example: 'Juma Shabani' },
                  username: { type: 'string', example: 'juma_shabani' },
                  email: { type: 'string', format: 'email', example: 'juma@example.co.tz' },
                  phoneNumber: { type: 'string', example: '+255712345678' },
                  password: { type: 'string', format: 'password', example: 'CitizenPassword2026!' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'User successfully registered' },
          400: { description: 'Validation failed' },
          409: { description: 'Email or username already in use' }
        }
      }
    },
    '/auth/login': {
      post: {
        summary: 'Citizen & Universal User Login',
        description: 'Authenticates with email/username and password. Returns JWT bearer token.',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: {
                  identifier: { type: 'string', example: 'juma@example.co.tz' },
                  password: { type: 'string', format: 'password', example: 'CitizenPassword2026!' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Login successful' },
          401: { description: 'Invalid credentials' }
        }
      }
    },
    '/auth/admin/login': {
      post: {
        summary: 'Dedicated Administrator Login',
        description: 'Authenticates administrative users and verifies role authorization.',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@mtaafix.go.tz' },
                  password: { type: 'string', format: 'password', example: 'AdminSecure2026!#MtaaFix' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Administrator authenticated successfully' },
          401: { description: 'Invalid administrative credentials' }
        }
      }
    },
    '/auth/me': {
      get: {
        summary: 'Get Current Authenticated User Profile',
        security: [{ BearerAuth: [] }],
        tags: ['Authentication'],
        responses: {
          200: { description: 'User profile retrieved' },
          401: { description: 'Unauthorized' }
        }
      }
    },
    '/geo/reverse': {
      post: {
        summary: 'Reverse Geocode GPS Coordinates',
        description: 'Converts latitude and longitude coordinates into administrative region, district, and ward hierarchy via OpenStreetMap Nominatim.',
        tags: ['Geolocation & Mapping'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['latitude', 'longitude'],
                properties: {
                  latitude: { type: 'number', example: -6.7885 },
                  longitude: { type: 'number', example: 39.2083 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Reverse geocode result with administrative levels' }
        }
      }
    },
    '/geo/nearby-services': {
      post: {
        summary: 'Search Nearby Verified Service Centers',
        description: 'Runs MongoDB 2dsphere proximity search and evaluates direct and road distances via OSRM.',
        tags: ['Geolocation & Mapping'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['latitude', 'longitude'],
                properties: {
                  latitude: { type: 'number', example: -6.7885 },
                  longitude: { type: 'number', example: 39.2083 },
                  departmentId: { type: 'string' },
                  centerType: { type: 'string', example: 'POLICE_STATION' },
                  maxDistanceMeters: { type: 'number', example: 25000 },
                  limit: { type: 'number', example: 5 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Nearby service centers retrieved with routing metrics' }
        }
      }
    },
    '/incidents': {
      post: {
        summary: 'Submit New Incident Report (Citizen)',
        description: 'Reports an incident with coordinates and optional image/video evidence. Automatically triggers department classification and Socket.IO escalation.',
        security: [{ BearerAuth: [] }],
        tags: ['Incidents'],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['incidentType', 'title', 'description', 'latitude', 'longitude'],
                properties: {
                  incidentType: {
                    type: 'string',
                    enum: ['FIRE', 'VIOLENCE', 'THEFT', 'WATER_LEAKAGE', 'WASTE_MANAGEMENT', 'ROAD_ACCIDENT', 'MEDICAL_EMERGENCY', 'DAMAGED_INFRASTRUCTURE', 'OTHER'],
                    example: 'FIRE'
                  },
                  title: { type: 'string', example: 'Residential electrical transformer fire' },
                  description: { type: 'string', example: 'Transformer sparked violently and caught fire near residential homes.' },
                  priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
                  latitude: { type: 'number', example: -6.7885 },
                  longitude: { type: 'number', example: 39.2083 },
                  reporterLatitude: { type: 'number', example: -6.7890 },
                  reporterLongitude: { type: 'number', example: 39.2090 },
                  landmark: { type: 'string', example: 'Opposite Shell Fuel Station' },
                  locationDetails: { type: 'string', example: 'Morogoro Road junction' },
                  media: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                    description: 'Up to 5 images (JPEG, PNG, WebP) or short videos (MP4, WebM)'
                  }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Incident submitted and tracking number issued' },
          400: { description: 'Validation or file format error' },
          401: { description: 'Unauthorized' }
        }
      },
      get: {
        summary: 'List Incidents (Citizens see own; Admins see all)',
        security: [{ BearerAuth: [] }],
        tags: ['Incidents'],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'incidentType', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'priority', in: 'query', schema: { type: 'string' } },
          { name: 'region', in: 'query', schema: { type: 'string' } },
          { name: 'district', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Incidents page retrieved' }
        }
      }
    },
    '/incidents/my-reports': {
      get: {
        summary: 'Get Reports Submitted By Current Citizen',
        security: [{ BearerAuth: [] }],
        tags: ['Incidents'],
        responses: {
          200: { description: 'List of own submitted incidents' }
        }
      }
    },
    '/incidents/tracking/{trackingNumber}': {
      get: {
        summary: 'Track Incident Status by Human-Readable Tracking Number',
        description: 'Allows citizens and officials to track incident progress using the MTF-YYYY-XXXXXX tracking code.',
        tags: ['Incidents'],
        parameters: [
          { name: 'trackingNumber', in: 'path', required: true, schema: { type: 'string', example: 'MTF-2026-000001' } }
        ],
        responses: {
          200: { description: 'Incident status information retrieved' },
          404: { description: 'Tracking number not found' }
        }
      }
    },
    '/incidents/{id}/status': {
      patch: {
        summary: 'Update Incident Status (Admin only)',
        security: [{ BearerAuth: [] }],
        tags: ['Incidents'],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED']
                  },
                  message: { type: 'string', example: 'Response team has been dispatched to location.' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Incident status updated and notification broadcast' },
          403: { description: 'Forbidden: Admin access required' }
        }
      }
    },
    '/incidents/{id}/assign': {
      patch: {
        summary: 'Assign / Reassign Departments (Admin only)',
        security: [{ BearerAuth: [] }],
        tags: ['Incidents'],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['departmentIds'],
                properties: {
                  departmentIds: { type: 'array', items: { type: 'string' } },
                  assignmentNotes: { type: 'string', example: 'Forwarded to Ubungo regional dispatch.' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Departments assigned successfully' }
        }
      }
    },
    '/admin/dashboard/overview': {
      get: {
        summary: 'Administrative KPI & Metrics Overview',
        security: [{ BearerAuth: [] }],
        tags: ['Admin Dashboard'],
        responses: {
          200: { description: 'Overview statistics retrieved' },
          403: { description: 'Forbidden: Admin access required' }
        }
      }
    },
    '/admin/dashboard/incidents-by-category': {
      get: {
        summary: 'Incident Breakdown by Category',
        security: [{ BearerAuth: [] }],
        tags: ['Admin Dashboard'],
        responses: { 200: { description: 'Category aggregation retrieved' } }
      }
    },
    '/admin/dashboard/incidents-by-region': {
      get: {
        summary: 'Incident Breakdown by Tanzanian Administrative Region',
        security: [{ BearerAuth: [] }],
        tags: ['Admin Dashboard'],
        responses: { 200: { description: 'Regional aggregation retrieved' } }
      }
    }
  }
};

const swaggerOptions = {
  swaggerDefinition,
  apis: [] // Definitions provided cleanly inline above for rock-solid stability
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);

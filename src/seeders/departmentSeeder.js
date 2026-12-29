import { Department } from '../models/Department.js';
import { logger } from '../utils/logger.js';

export const INITIAL_DEPARTMENTS = [
  {
    name: 'Tanzania Police Force',
    slug: 'tanzania-police-force',
    departmentCode: 'POLICE',
    description: 'Responsible for public safety, law enforcement, crime response, theft, and traffic management.',
    incidentTypes: ['VIOLENCE', 'THEFT', 'ROAD_ACCIDENT'],
    regions: ['ALL'],
    contactPhone: '112',
    contactEmail: 'emergency@police.go.tz',
    isActive: true
  },
  {
    name: 'Fire and Rescue Services',
    slug: 'fire-and-rescue-services',
    departmentCode: 'FIRE_RESCUE',
    description: 'Firefighting, search, rescue, and disaster emergency intervention.',
    incidentTypes: ['FIRE', 'ROAD_ACCIDENT'],
    regions: ['ALL'],
    contactPhone: '114',
    contactEmail: 'operations@rescue.go.tz',
    isActive: true
  },
  {
    name: 'Health & Emergency Services',
    slug: 'health-emergency-services',
    departmentCode: 'HEALTH',
    description: 'National and regional public health services, ambulance dispatch, and medical emergencies.',
    incidentTypes: ['MEDICAL_EMERGENCY', 'ROAD_ACCIDENT'],
    regions: ['ALL'],
    contactPhone: '115',
    contactEmail: 'emergency@moh.go.tz',
    isActive: true
  },
  {
    name: 'Dar es Salaam Water and Sewerage Authority (DAWASA)',
    slug: 'dawasa',
    departmentCode: 'WATER_DAWASA',
    description: 'Clean water distribution, pipe repair, and sewerage management across Dar es Salaam and Pwani regions.',
    incidentTypes: ['WATER_LEAKAGE'],
    regions: ['Dar es Salaam', 'Pwani'],
    contactPhone: '0800110064',
    contactEmail: 'info@dawasa.go.tz',
    isActive: true
  },
  {
    name: 'Dodoma Urban Water Supply and Sanitation Authority (DUWASA)',
    slug: 'duwasa',
    departmentCode: 'WATER_DUWASA',
    description: 'Responsible water authority specifically covering the Dodoma capital territory.',
    incidentTypes: ['WATER_LEAKAGE'],
    regions: ['Dodoma'],
    contactPhone: '0800110033',
    contactEmail: 'info@duwasa.go.tz',
    isActive: true
  },
  {
    name: 'Municipal Councils & Waste Management',
    slug: 'municipal-councils',
    departmentCode: 'MUNICIPAL',
    description: 'Local government authorities managing solid waste collection, drainage, and local infrastructure maintenance.',
    incidentTypes: ['WASTE_MANAGEMENT', 'DAMAGED_INFRASTRUCTURE', 'OTHER'],
    regions: ['ALL'],
    contactPhone: '+255222111111',
    contactEmail: 'waste@tamisemi.go.tz',
    isActive: true
  }
];

export async function seedDepartments() {
  try {
    const seededDepartments = [];

    for (const deptData of INITIAL_DEPARTMENTS) {
      const existing = await Department.findOne({ departmentCode: deptData.departmentCode });
      if (!existing) {
        const created = await Department.create(deptData);
        seededDepartments.push(created);
        logger.info(`[Department Seeder] Created department: ${created.name} (${created.departmentCode})`);
      } else {
        seededDepartments.push(existing);
      }
    }

    logger.info(`[Department Seeder] Department initialization completed (${seededDepartments.length} available)`);
    return seededDepartments;
  } catch (error) {
    logger.error(`[Department Seeder Error] ${error.message}`);
    throw error;
  }
}

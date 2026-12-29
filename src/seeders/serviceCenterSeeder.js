import { ServiceCenter } from '../models/ServiceCenter.js';
import { Department } from '../models/Department.js';
import { logger } from '../utils/logger.js';

export async function seedServiceCenters(adminUser = null) {
  try {
    const policeDept = await Department.findOne({ departmentCode: 'POLICE' });
    const fireDept = await Department.findOne({ departmentCode: 'FIRE_RESCUE' });
    const healthDept = await Department.findOne({ departmentCode: 'HEALTH' });
    const dawasaDept = await Department.findOne({ departmentCode: 'WATER_DAWASA' });
    const municipalDept = await Department.findOne({ departmentCode: 'MUNICIPAL' });

    if (!policeDept || !fireDept || !healthDept || !dawasaDept) {
      logger.warn('[ServiceCenter Seeder] Required departments not yet seeded. Skipping service center seeder.');
      return [];
    }

    const CENTERS = [
      {
        legacyName: '[DEMO MOCK] Dar es Salaam Central Police Station',
        name: 'Dar es Salaam Central Police Station (Kituo Kikuu cha Polisi Posta)',
        departmentId: policeDept._id,
        centerType: 'POLICE_STATION',
        region: 'Dar es Salaam',
        district: 'Ilala',
        ward: 'Kivukoni',
        address: 'Sokoine Drive / Ohio Street, Kivukoni, Ilala, Dar es Salaam',
        phoneNumber: '+255222115555',
        email: 'central.police@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2882, -6.8163] // [longitude, latitude]
        },
        coverageRegions: ['Dar es Salaam', 'Ilala'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Ubungo Police Station',
        name: 'Kituo cha Polisi Ubungo (Urafiki Police Station)',
        departmentId: policeDept._id,
        centerType: 'POLICE_STATION',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Ubungo',
        address: 'Morogoro Road, Urafiki / Ubungo, Dar es Salaam',
        phoneNumber: '+255222450111',
        email: 'ubungo.police@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2155, -6.7921] // Real Urafiki/Ubungo Police coordinates
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: 'Mabibo Mpakani Police Station',
        name: 'Mabibo Mpakani Police Station (Kituo cha Polisi Mabibo)',
        departmentId: policeDept._id,
        centerType: 'POLICE_STATION',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Mabibo',
        address: 'Mabibo Mpakani, Kata ya Mabibo, Ubungo, Dar es Salaam',
        phoneNumber: '112',
        email: 'mabibo.police@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2287676, -6.8035477] // Verified OpenStreetMap coordinates
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Ilala Fire & Rescue Station',
        name: 'Kituo Kikuu cha Zimamoto na Uokoaji Ilala (Fire HQ)',
        departmentId: fireDept._id,
        centerType: 'FIRE_STATION',
        region: 'Dar es Salaam',
        district: 'Ilala',
        ward: 'Jangwani',
        address: 'Fire Roundabout, Morogoro Road, Ilala, Dar es Salaam',
        phoneNumber: '114',
        email: 'fire.ilala@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2785, -6.8122]
        },
        coverageRegions: ['Dar es Salaam'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Ubungo Fire & Disaster Station',
        name: 'Kituo cha Zimamoto na Uokoaji Ubungo',
        departmentId: fireDept._id,
        centerType: 'FIRE_STATION',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Ubungo',
        address: 'Mandela Road / Morogoro Road, Ubungo, Dar es Salaam',
        phoneNumber: '+255222450222',
        email: 'fire.ubungo@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2201, -6.7891]
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo', 'Kinondoni'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Muhimbili National Hospital Emergency Center',
        name: 'Hospitali ya Taifa Muhimbili (MNH Emergency Center)',
        departmentId: healthDept._id,
        centerType: 'HOSPITAL',
        region: 'Dar es Salaam',
        district: 'Ilala',
        ward: 'Upanga Magharibi',
        address: 'Kalenga Street, Upanga, Ilala, Dar es Salaam',
        phoneNumber: '115',
        email: 'emergency.muhimbili@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2748, -6.8065]
        },
        coverageRegions: ['Dar es Salaam'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Sinza Health Center (Hospitali ya Sinza Palestina)',
        name: 'Hospitali ya Sinza Palestina (Sinza Health Center)',
        departmentId: healthDept._id,
        centerType: 'HEALTH_CENTER',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Sinza',
        address: 'Sinza Kwaremi, Ubungo, Dar es Salaam',
        phoneNumber: '+255222771234',
        email: 'sinza.health@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2312, -6.7820]
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo', 'Kinondoni'],
        operatingHours: '24/7',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] DAWASA Ubungo Regional Water Office',
        name: 'Mamlaka ya Maji DAWASA — Ofisi ya Kanda Ubungo',
        departmentId: dawasaDept._id,
        centerType: 'WATER_OFFICE',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Ubungo',
        address: 'Ubungo Maji, Morogoro Road, Ubungo, Dar es Salaam',
        phoneNumber: '0800110064',
        email: 'ubungo.dawasa@mtaafix.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2130, -6.7801]
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo'],
        operatingHours: '08:00 - 17:00 (Emergency Crew 24/7)',
        isActive: true,
        isVerified: true
      },
      {
        legacyName: '[DEMO MOCK] Ubungo Municipal Council Waste Management Office',
        name: 'Halmashauri ya Manispaa ya Ubungo (Ubungo Municipal Council)',
        departmentId: municipalDept ? municipalDept._id : dawasaDept._id,
        centerType: 'MUNICIPAL_OFFICE',
        region: 'Dar es Salaam',
        district: 'Ubungo',
        ward: 'Ubungo',
        address: 'Ofisi za Manispaa ya Ubungo, Morogoro Road, Dar es Salaam',
        phoneNumber: '+255222926341',
        email: 'info@ubungomc.go.tz',
        location: {
          type: 'Point',
          coordinates: [39.2116, -6.7865] // Real Ubungo Municipal District center
        },
        coverageRegions: ['Dar es Salaam', 'Ubungo'],
        operatingHours: '08:00 - 16:30',
        isActive: true,
        isVerified: true
      }
    ];

    const seededCenters = [];
    for (const item of CENTERS) {
      const { legacyName, ...centerData } = item;
      const existing = await ServiceCenter.findOne({
        $or: [{ name: centerData.name }, { name: legacyName }]
      });
      if (!existing) {
        if (adminUser) {
          centerData.createdBy = adminUser._id;
        }
        const created = await ServiceCenter.create(centerData);
        seededCenters.push(created);
        logger.info(`[ServiceCenter Seeder] Created service center: ${created.name}`);
      } else {
        Object.assign(existing, centerData);
        await existing.save();
        seededCenters.push(existing);
      }
    }

    logger.info(`[ServiceCenter Seeder] Service centers initialized (${seededCenters.length} active and verified)`);
    return seededCenters;
  } catch (error) {
    logger.error(`[ServiceCenter Seeder Error] ${error.message}`);
    throw error;
  }
}

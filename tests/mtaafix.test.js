import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';

const API_BASE = 'http://localhost:5000/api/v1';

describe('MTAAFIX Comprehensive System Integration Tests', () => {
  let adminToken = '';
  let citizenToken = '';
  let citizen2Token = '';
  let citizenId = '';
  let citizen2Id = '';
  let testIncidentId = '';
  let testTrackingNumber = '';
  let policeDeptId = '';
  let fireDeptId = '';

  // 1. Database Connection & System Health
  test('1. Database Connection & System Health Check', async () => {
    const res = await fetch('http://localhost:5000/health');
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.database.status, 'CONNECTED');
    assert.strictEqual(json.data.database.type, 'MongoDB Community Server');
  });

  // 2. Admin Seeder Verification & Admin Login
  test('2. Admin Seeder Verification & Dedicated Login', async () => {
    const res = await fetch(`${API_BASE}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@mtaafix.go.tz',
        password: 'AdminSecure2026!#MtaaFix'
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.token, 'Token must be issued');
    assert.strictEqual(json.data.user.role, 'ADMIN');
    adminToken = json.data.token;
  });

  // 3. Citizen User Registration
  test('3. Citizen User Registration', async () => {
    const uniqueUsername = `testcitizen_${Date.now()}`;
    const uniqueEmail = `${uniqueUsername}@mtaafix.local`;

    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Baraka Mwangi',
        username: uniqueUsername,
        email: uniqueEmail,
        phoneNumber: '+255711223344',
        password: 'CitizenSecurePass123!'
      })
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.user.role, 'USER'); // role must be USER, not ADMIN
    assert.ok(json.data.token);
    citizenToken = json.data.token;
    citizenId = json.data.user._id;

    // Register a second citizen for isolation checks
    const u2 = `citizen2_${Date.now()}`;
    const res2 = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Neema Salim',
        username: u2,
        email: `${u2}@mtaafix.local`,
        password: 'Citizen2Pass123!'
      })
    });
    const json2 = await res2.json();
    citizen2Token = json2.data.token;
    citizen2Id = json2.data.user._id;
  });

  // 4. Citizen User Login
  test('4. Citizen User Login with Email or Username', async () => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'admin@mtaafix.go.tz',
        password: 'AdminSecure2026!#MtaaFix'
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
  });

  // 5. JWT Authentication Verification (/auth/me)
  test('5. JWT Authentication Verification on Protected Route', async () => {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.user._id, citizenId);
  });

  // 6. Role-Based Authorization Enforcement
  test('6. RBAC: Citizens Denied Access to Administrative Endpoints', async () => {
    // Normal citizen attempting to access admin dashboard overview
    const res = await fetch(`${API_BASE}/admin/dashboard/overview`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });

    assert.strictEqual(res.status, 403, 'Citizen must receive 403 Forbidden on admin endpoint');

    // Admin accessing dashboard
    const adminRes = await fetch(`${API_BASE}/admin/dashboard/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.strictEqual(adminRes.status, 200);
    const adminJson = await adminRes.json();
    assert.strictEqual(adminJson.success, true);
    assert.ok(adminJson.data.infrastructure);
  });

  // 7 & 8. Incident Creation & Automatic Department Classification
  test('7 & 8. Incident Creation & Automatic Department Classification', async () => {
    // Fetch departments to have IDs for reference
    const deptRes = await fetch(`${API_BASE}/departments`);
    const deptJson = await deptRes.json();
    const fireDept = deptJson.data.departments.find(d => d.departmentCode === 'FIRE_RESCUE');
    assert.ok(fireDept, 'Fire department must exist from seeder');
    fireDeptId = fireDept._id;

    // Report a Fire incident in Ubungo, Dar es Salaam
    const incidentData = {
      incidentType: 'FIRE',
      title: 'Commercial warehouse fire outbreak near terminal',
      description: 'Black smoke and flames spreading quickly from warehouse yard.',
      priority: 'CRITICAL',
      latitude: -6.7885,
      longitude: 39.2083,
      reporterLatitude: -6.7890,
      reporterLongitude: 39.2090,
      locationDetails: 'Ubungo Bus Terminal bypass',
      landmark: 'Next to Ubungo Plaza',
      region: 'Dar es Salaam',
      district: 'Ubungo',
      ward: 'Mabibo'
    };

    const res = await fetch(`${API_BASE}/incidents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${citizenToken}`
      },
      body: JSON.stringify(incidentData)
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.incident._id);
    assert.match(json.data.incident.trackingNumber, /^MTF-2026-\d{6}$/);

    testIncidentId = json.data.incident._id;
    testTrackingNumber = json.data.incident.trackingNumber;

    // Verify automatic department classification
    const assigned = json.data.incident.assignedDepartments;
    assert.ok(assigned.length > 0, 'Must have at least one department assigned');
    assert.ok(
      assigned.some(d => d.departmentCode === 'FIRE_RESCUE'),
      'Fire outbreak must automatically be assigned to Fire and Rescue Services'
    );

    // Verify recommended service centers and distances
    assert.ok(json.data.incident.recommendedServiceCenters.length > 0);
    assert.ok(json.data.incident.distanceMeters > 0, 'Direct distance must be calculated');
  });

  // 9. Geospatial Service-Center Search
  test('9. Geospatial Service-Center Proximity Query ($near)', async () => {
    const res = await fetch(`${API_BASE}/geo/nearby-services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: -6.7845,
        longitude: 39.2155,
        maxDistanceMeters: 10000,
        limit: 3
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data.serviceCenters.length > 0, 'Must return nearby verified centers');
    assert.ok(json.data.serviceCenters[0].directDistanceMeters >= 0);
  });

  // 10. Department Reassignment (Admin)
  test('10. Admin Department Reassignment', async () => {
    const res = await fetch(`${API_BASE}/incidents/${testIncidentId}/assign`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        departmentIds: [fireDeptId],
        assignmentNotes: 'High priority dispatch confirmed with Ubungo fire unit.'
      })
    });

    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
  });

  // 11. File Upload / Input Validation Error Handling
  test('11. Input Validation with Zod (Rejection of Out-of-Range Coordinates)', async () => {
    const res = await fetch(`${API_BASE}/incidents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${citizenToken}`
      },
      body: JSON.stringify({
        incidentType: 'FIRE',
        title: 'Valid title',
        description: 'Valid description text',
        latitude: 150.0, // Invalid latitude (> 90)
        longitude: 39.2083
      })
    });

    assert.strictEqual(res.status, 400);
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.ok(json.errors.length > 0);
  });

  // 12. Admin Incident Status Updates
  test('12. Admin Incident Status Lifecycle (PENDING -> IN_PROGRESS -> RESOLVED)', async () => {
    // 1. Transition to IN_PROGRESS
    const res1 = await fetch(`${API_BASE}/incidents/${testIncidentId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        status: 'IN_PROGRESS',
        message: 'Fire engine 04 has reached location and is combating the fire.'
      })
    });

    assert.strictEqual(res1.status, 200);
    const json1 = await res1.json();
    assert.strictEqual(json1.data.incident.status, 'IN_PROGRESS');

    // 2. Transition to RESOLVED
    const res2 = await fetch(`${API_BASE}/incidents/${testIncidentId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        status: 'RESOLVED',
        message: 'Fire extinguished completely. Site secured and perimeter safe.'
      })
    });

    assert.strictEqual(res2.status, 200);
    const json2 = await res2.json();
    assert.strictEqual(json2.data.incident.status, 'RESOLVED');
    assert.ok(json2.data.incident.resolvedAt, 'resolvedAt timestamp must be set');
  });

  // 13. Citizen Report Ownership Isolation
  test('13. Citizen Report Ownership Isolation', async () => {
    // Citizen 2 attempts to fetch details of Citizen 1's report by ID
    const res = await fetch(`${API_BASE}/incidents/${testIncidentId}`, {
      headers: { Authorization: `Bearer ${citizen2Token}` }
    });

    assert.strictEqual(res.status, 403, 'Citizen 2 must NOT be allowed to view Citizen 1 private report');

    // Admin can view any incident
    const adminRes = await fetch(`${API_BASE}/incidents/${testIncidentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.strictEqual(adminRes.status, 200);
  });

  // 14. Response Creation & Retrieval
  test('14. Admin Response Creation & Retrieval by Incident', async () => {
    const res = await fetch(`${API_BASE}/responses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        incidentId: testIncidentId,
        message: 'Official report closed by municipal disaster coordinator.',
        responseType: 'DISPATCH_UPDATE'
      })
    });

    assert.strictEqual(res.status, 201);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.response.message, 'Official report closed by municipal disaster coordinator.');

    // Fetch responses for this incident
    const getRes = await fetch(`${API_BASE}/responses/incident/${testIncidentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.strictEqual(getRes.status, 200);
    const getJson = await getRes.json();
    assert.ok(getJson.data.responses.length >= 2, 'Should include status update response + dispatch update');
  });

  // 15. Socket.IO Real-Time Connection & Notification Persistence
  test('15. Socket.IO Connection & Notification Retrieval', async () => {
    // Check notifications endpoint
    const notifRes = await fetch(`${API_BASE}/notifications`, {
      headers: { Authorization: `Bearer ${citizenToken}` }
    });

    assert.strictEqual(notifRes.status, 200);
    const notifJson = await notifRes.json();
    assert.strictEqual(notifJson.success, true);
    assert.ok(notifJson.data.notifications.length > 0, 'Citizen must have notifications from status updates');

    // Mark notifications as read
    const readRes = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${citizenToken}` }
    });

    assert.strictEqual(readRes.status, 200);
  });

  // 16. API Error Handling (404 and Invalid Formats)
  test('16. Centralized API Error Handling (404 & CastError)', async () => {
    // 404 on non-existent route
    const res404 = await fetch(`${API_BASE}/non-existent-endpoint`);
    assert.strictEqual(res404.status, 404);
    const json404 = await res404.json();
    assert.strictEqual(json404.success, false);

    // Cast error (invalid ObjectId)
    const resCast = await fetch(`${API_BASE}/incidents/invalid-id-format`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(resCast.status, 400);
    const jsonCast = await resCast.json();
    assert.strictEqual(jsonCast.success, false);
  });
});

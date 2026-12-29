import fs from 'fs';
import path from 'path';

async function testFileUpload() {
  const loginRes = await fetch('http://localhost:5000/api/v1/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@mtaafix.go.tz',
      password: 'AdminSecure2026!#MtaaFix'
    })
  });
  const { data: { token } } = await loginRes.json();

  // Create a minimal 1x1 PNG image buffer
  const samplePngBuffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );

  const formData = new FormData();
  formData.append('incidentType', 'WATER_LEAKAGE');
  formData.append('title', 'Water burst with image evidence');
  formData.append('description', 'High pressure leakage near main road junction');
  formData.append('priority', 'HIGH');
  formData.append('latitude', '-6.7801');
  formData.append('longitude', '39.2130');
  formData.append('region', 'Dar es Salaam');
  formData.append('district', 'Ubungo');
  formData.append('ward', 'Ubungo');

  const fileBlob = new Blob([samplePngBuffer], { type: 'image/png' });
  formData.append('media', fileBlob, 'pipe_leak.png');

  const res = await fetch('http://localhost:5000/api/v1/incidents', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });

  const json = await res.json();
  console.log('Upload response status:', res.status);
  console.log('Evidence metadata:', JSON.stringify(json.data.incident.evidence, null, 2));

  if (json.data.incident.evidence && json.data.incident.evidence.length > 0) {
    const evidence = json.data.incident.evidence[0];
    if (evidence.mimeType === 'image/webp' && evidence.processed === true) {
      console.log('SUCCESS: Image was processed with Sharp into optimized WebP and saved!');
    }
  }
}

testFileUpload().catch(console.error);

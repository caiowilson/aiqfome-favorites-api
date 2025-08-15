import fs from 'fs';
import path from 'path';

const collPath = path.resolve(process.cwd(), 'artifacts', 'postman', 'collection.json');

if (!fs.existsSync(collPath)) {
  console.error('Collection not found at', collPath, '\nRun: pnpm postman:collection');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(collPath, 'utf-8'));

// Ensure collection-level bearer auth uses env var {{jwt}}
(data as any).auth = {
  type: 'bearer',
  bearer: [{ key: 'token', value: '{{jwt}}', type: 'string' }]
};

fs.writeFileSync(collPath, JSON.stringify(data, null, 2));
console.log('Patched collection auth to use bearer {{jwt}} at collection level.');

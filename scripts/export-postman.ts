import fs from 'fs';
import path from 'path';
import http from 'http';
import https from 'https';

type LoginResponse = { token: string; user?: { id?: string; email?: string; role?: string } };

type ReqOptions = (http.RequestOptions | https.RequestOptions) & {
  protocol?: 'http:' | 'https:';
  body?: any;
};

async function httpRequest<T = any>(options: ReqOptions): Promise<T> {
  const { body, protocol, ...opts } = options as any;
  return new Promise<T>((resolve, reject) => {
    const agent = protocol === 'https:' ? https : http;
    const req = agent.request({ ...(opts as any) }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf-8');
        const ct = res.headers['content-type'] || '';
        try {
          if (
            String(ct).includes('application/json') ||
            raw.trim().startsWith('{') ||
            raw.trim().startsWith('[')
          ) {
            resolve(JSON.parse(raw));
          } else {
            // @ts-ignore allow returning string
            resolve(raw);
          }
        } catch {
          // @ts-ignore allow returning string
          resolve(raw);
        }
      });
    });
    req.on('error', reject);
    if (body) {
      const data = typeof body === 'string' ? body : JSON.stringify(body);
      req.write(data);
    }
    req.end();
  });
}

async function main() {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const url = new URL(baseUrl);

  // 1) Fetch OpenAPI JSON from running server, or fallback to generating from source
  let openapi: any;
  let serverReachable = true;
  try {
    openapi = await httpRequest({
      method: 'GET',
      hostname: url.hostname,
      port: url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80,
      path: '/docs.json',
      protocol: url.protocol as 'http:' | 'https:',
      headers: { Accept: 'application/json' }
    });
  } catch {
    serverReachable = false;
    // Try to import swaggerSpec directly (ts-node runtime)
    try {
      const mod = await import(path.resolve(process.cwd(), 'src/infra/http/swagger.ts'));
      // @ts-ignore TS can't infer exported const type from dynamic import
      openapi = (mod as any).swaggerSpec;
    } catch (e2) {
      console.warn(
        'Could not fetch or import OpenAPI spec. Ensure the server is running or ts-node can import src/infra/http/swagger.ts'
      );
      throw e2;
    }
  }

  // 2) Try to acquire JWT from /v1/login for local live tests
  let token: string | undefined;
  try {
    if (!serverReachable) throw new Error('server not reachable');
    const loginBody = {
      email: process.env.ADMIN_USER_EMAIL || 'admin@example.com',
      password: process.env.ADMIN_PASSWORD || 'Admin123!'
    };
    const login = await httpRequest<LoginResponse>({
      method: 'POST',
      hostname: url.hostname,
      port: url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80,
      path: '/v1/login',
      protocol: url.protocol as 'http:' | 'https:',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: loginBody
    });
    token = login?.token;
  } catch {
    // ignore; server may be down or credentials wrong
  }

  // 3) Build a Postman environment JSON
  const env = {
    id: 'favorites-api-local',
    name: 'Favorites API Local',
    values: [
      { key: 'baseUrl', value: baseUrl, type: 'text', enabled: true },
      { key: 'jwt', value: token || '', type: 'text', enabled: true }
    ],
    _postman_variable_scope: 'environment',
    _postman_exported_at: new Date().toISOString(),
    _postman_exported_using: 'script'
  } as any;

  const outDir = path.resolve(process.cwd(), 'artifacts', 'postman');
  fs.mkdirSync(outDir, { recursive: true });
  const envPath = path.join(outDir, 'favorites-api-local.postman_environment.json');
  const oaPath = path.join(outDir, 'openapi.json');
  fs.writeFileSync(envPath, JSON.stringify(env, null, 2));
  fs.writeFileSync(oaPath, JSON.stringify(openapi, null, 2));

  // 4) Minimal README snippet for users
  const readmePath = path.join(outDir, 'README.txt');
  const readme = [
    'How to import in Postman/Hoppscotch:',
    '- Import openapi.json as a collection (Postman: File > Import > OpenAPI).',
    '- Import favorites-api-local.postman_environment.json as an environment.',
    '- Select the environment and run requests. The Authorization header can use {{jwt}}.',
    '',
    'If jwt is empty, start the server and re-run: pnpm postman:export',
    'BASE_URL can be overridden: BASE_URL=http://localhost:3001 pnpm postman:export'
  ].join('\n');
  fs.writeFileSync(readmePath, readme);

  console.log('Postman artifacts written to', outDir);
  if (!token) {
    console.warn(
      'JWT token could not be acquired. Start the API and ensure ADMIN_PASSWORD/ADMIN_USER_EMAIL are set, then re-run.'
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

const { spawnSync } = require('node:child_process');

const path = require('node:path');
const root = path.resolve(__dirname, '..', '..');
const composeFile = path.join(root, 'docker-compose.tenant-test.yml');
const testUrl = 'postgresql://tenant_test:tenant_test_password@localhost:55432/my_first_home_interiors_tenant_test?schema=public';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const testIdentity = new URL(testUrl);

function isTestDatabase(urlValue) {
  try {
    const url = new URL(urlValue);
    return url.protocol === testIdentity.protocol && url.hostname === testIdentity.hostname && url.port === testIdentity.port && url.pathname === testIdentity.pathname;
  } catch {
    return false;
  }
}

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: path.join(root, 'backend'),
    stdio: 'inherit',
    shell: process.platform === 'win32' && command !== process.execPath,
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status ?? 1}`);
}

function compose(args) {
  const result = spawnSync('docker', ['compose', '-f', composeFile, ...args], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`docker compose failed: ${args.join(' ')}`);
}

if (process.env.DATABASE_URL && !isTestDatabase(process.env.DATABASE_URL)) throw new Error('DATABASE_URL must identify only the disposable tenant test database');
console.log(`Tenant test database: ${testIdentity.hostname}:${testIdentity.port}/${testIdentity.pathname.slice(1)}`);
try {
  compose(['down', '--remove-orphans']);
  compose(['up', '-d', '--wait']);
  run(npx, ['prisma', 'migrate', 'deploy', '--schema', 'prisma/schema.prisma'], { DATABASE_URL: testUrl });
  run(npx, ['prisma', 'generate', '--schema', 'prisma/schema.prisma'], { DATABASE_URL: testUrl });
  run(npx, ['prisma', 'validate', '--schema', 'prisma/schema.prisma'], { DATABASE_URL: testUrl });
  run(npx, ['prisma', 'db', 'seed'], { DATABASE_URL: testUrl });
  run(process.execPath, ['-r', 'ts-node/register', 'prisma/tenant-integrity.ts'], { DATABASE_URL: testUrl });
  run(process.execPath, ['-r', 'ts-node/register', 'prisma/catalogue-vendor-integrity.ts'], { DATABASE_URL: testUrl });
  run(process.execPath, ['-r', 'ts-node/register', 'prisma/tenant-backfill-negative.ts'], { DATABASE_URL: testUrl });
  run(process.execPath, ['-r', 'ts-node/register', 'prisma/tenant-backfill.ts', '--dry-run'], { DATABASE_URL: testUrl });
  run(npm, ['test', '--', '--runInBand'], { DATABASE_URL: testUrl });
  run(npm, ['run', 'build'], { DATABASE_URL: testUrl });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  compose(['down', '--remove-orphans']);
}

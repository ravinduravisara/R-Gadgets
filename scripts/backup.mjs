import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const isLocal = process.argv.includes('--local');
const modeFlag = isLocal ? '--local' : '--remote';
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.resolve('backups');
fs.mkdirSync(backupDir, { recursive: true });
const outFile = path.join(backupDir, `rgadgets-db-${isLocal ? 'local' : 'remote'}-${timestamp}.sql`);

console.log(`Exporting D1 database (${modeFlag}) to ${outFile}...`);
execFileSync('npx', ['wrangler', 'd1', 'export', 'rgadgets-db', modeFlag, '--output', outFile], {
  stdio: 'inherit',
});
console.log('Backup saved:', outFile);

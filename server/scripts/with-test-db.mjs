// Runs any command against a separate database (default "microlaunch_test") on the same cluster as server/.env,
// so you can seed and try things without touching real data.   Usage: node scripts/with-test-db.mjs <command> [args...]
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const line = fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='))
if (!line) { console.error('DATABASE_URL is missing in server/.env'); process.exit(1) }
const name = process.env.TEST_DB_NAME || 'microlaunch_test'
const raw = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '')
const [base, query = ''] = raw.split('?')
const url = base.replace(/\/[^/@]*$/, (m) => (m.startsWith('/') && !m.includes(':') && base.split('/').length > 3 ? '' : m)).replace(/\/$/, '') + `/${name}` + (query ? `?${query}` : '')
console.log(`[test-db] using database "${name}" (your real data is not touched)`)
const [cmd, ...args] = process.argv.slice(2)
spawn(cmd, args, { cwd: root, stdio: 'inherit', shell: true, env: { ...process.env, DATABASE_URL: url } }).on('close', (c) => process.exit(c ?? 0))

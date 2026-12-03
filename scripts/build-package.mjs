import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'

const root = new URL('../', import.meta.url)
// TypeScript does not remove outputs for sources deleted since the last build.
rmSync(new URL('dist', root), { recursive: true, force: true })
execFileSync('bun', ['run', 'build'], { cwd: root, stdio: 'inherit' })

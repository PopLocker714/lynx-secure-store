import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function git(...args) {
    return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

if (git('status', '--porcelain') !== '') {
    throw new Error('Commit all source changes before release preparation')
}
const sourceCommit = git('rev-parse', 'HEAD')
const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'))
const changelog = readFileSync('CHANGELOG.md', 'utf8').split(/\r?\n/)
if (
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
    !changelog.includes(`## ${version}`)
) {
    throw new Error('Commit a release version with its changelog before preparation')
}

execFileSync('bun', ['run', 'check:package'], { stdio: 'inherit' })

const evidence = JSON.parse(readFileSync('artifacts/package-evidence.json', 'utf8'))
if (evidence.sourceCommit !== sourceCommit || evidence.dirty !== false) {
    throw new Error('The package check did not run from the expected clean commit')
}
if (evidence.name !== name || evidence.version !== version) {
    throw new Error('The inspected archive does not match the release metadata')
}
const archive = readFileSync(evidence.tarball)
const sha256 = createHash('sha256').update(archive).digest('hex')
if (sha256 !== evidence.sha256) {
    throw new Error('The package archive changed after inspection')
}

const directory = join('artifacts', 'release-candidate', sha256)
mkdirSync(directory, { recursive: true })
writeFileSync(join(directory, 'package.tgz'), archive)
const manifest = { schemaVersion: 1, name, version, sourceCommit, sha256 }
writeFileSync(join(directory, 'manifest.json'), `${JSON.stringify(manifest, null, 4)}\n`)
console.log(`Prepared ${name}@${version} in ${directory}`)

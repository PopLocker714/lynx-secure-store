import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
    git,
    readJson,
    requireCleanSource,
    requireValue,
    sha256,
    validateMetadata,
} from './artifact.mjs'

requireCleanSource()
requireValue(
    process.env.RELEASE_TARBALL === undefined,
    'Prepare must pack source; RELEASE_TARBALL is inspection-only'
)
const sourceCommit = git('rev-parse', 'HEAD')
const metadata = readJson('package.json')
validateMetadata(metadata, readFileSync('CHANGELOG.md', 'utf8'))
const policyFile = 'release/policy.json'
const { repository } = readJson(policyFile)
const inActions = process.env.GITHUB_ACTIONS === 'true'
const prepareRunId = inActions ? process.env.GITHUB_RUN_ID : null
if (inActions) {
    requireValue(
        process.env.GITHUB_SHA === sourceCommit &&
            process.env.GITHUB_REF === 'refs/heads/main' &&
            process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' &&
            process.env.GITHUB_REPOSITORY === repository &&
            /^\d+$/.test(prepareRunId ?? ''),
        'Official preparation requires a manual workflow run on the committed main branch'
    )
}

execFileSync('bun', ['run', 'check:package'], { stdio: 'inherit' })

requireCleanSource()
const evidence = readJson('artifacts/package-evidence.json')
requireValue(
    evidence.sourceCommit === sourceCommit &&
        evidence.dirty === false &&
        evidence.name === metadata.name &&
        evidence.version === metadata.version,
    'The inspected archive does not match the expected clean commit and release metadata'
)
const archive = readFileSync(evidence.tarball)
requireValue(sha256(archive) === evidence.sha256, 'The package archive changed after inspection')

const directory = inActions
    ? join('artifacts', 'release-candidate')
    : join('artifacts', 'release-candidate', evidence.sha256)
mkdirSync(directory, { recursive: true })
writeFileSync(join(directory, 'package.tgz'), archive)
const manifest = {
    schemaVersion: 1,
    name: metadata.name,
    version: metadata.version,
    sourceCommit,
    sha256: evidence.sha256,
    policySha256: sha256(readFileSync(policyFile)),
    prepareRunId,
    repository,
}
writeFileSync(join(directory, 'manifest.json'), `${JSON.stringify(manifest, null, 4)}\n`)
console.log(`Prepared ${metadata.name}@${metadata.version} in ${directory}`)

import { execFileSync } from 'node:child_process'
import { checkKotlinFormat } from './native-tools.mjs'

checkKotlinFormat()
execFileSync(
    './android-check/gradlew',
    [
        '-PlynxSecureStoreStrictChecks=true',
        '-p',
        'android-check',
        ':lynx-secure-store:assembleDebug',
        ':lynx-secure-store:assembleRelease',
        ':lynx-secure-store:lintDebug',
        ':lynx-secure-store:lintRelease',
        '--no-daemon',
        '--stacktrace',
    ],
    { stdio: 'inherit' }
)

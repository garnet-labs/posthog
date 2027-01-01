import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const client = readFileSync('storage.ts', 'utf8')
writeFileSync('client.mts', `
    import { S3Client } from '@aws-sdk/client-s3'
    import { HttpsProxyAgent } from 'https-proxy-agent'
    import { defaultProvider } from '@aws-sdk/credential-provider-node'
    import { NodeHttpHandler } from '@smithy/node-http-handler'
    const config = { s3Region: 'us-east-1' }
    const log = console
    ${client}
    export { getS3Client }
`)

writeFileSync('identity.fixture', 'local-fixture')
Object.assign(process.env, {
    HTTPS_PROXY: 'http://192.0.2.3:8080',
    AWS_ENDPOINT_URL_STS: 'https://192.0.2.2:8443',
    AWS_WEB_IDENTITY_TOKEN_FILE: resolve('identity.fixture'),
    AWS_ROLE_ARN: 'arn:aws:iam::000000000000:role/fixture',
    AWS_ROLE_SESSION_NAME: 'local',
    AWS_REGION: 'us-east-1',
    AWS_MAX_ATTEMPTS: '1',
    AWS_EC2_METADATA_DISABLED: 'true'
})
const { getS3Client } = await import('./client.mts')
const s3 = getS3Client()
try {
    await assert.rejects(s3.config.credentials())
} finally {
    s3.destroy()
}
const events = readFileSync('observations.jsonl', 'utf8').trim().split('\n').filter(Boolean)
assert.equal(events.length, 1)

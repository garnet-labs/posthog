import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const mode = process.argv[2]
const source = readFileSync('storage.ts', 'utf8')
let client = source.slice(source.indexOf('let s3Client:'), source.indexOf('const FORMAT_META:'))
assert.match(client, /function getS3Client/)
if (mode === 'separate') {
    const handler = '...(requestHandler ? { requestHandler } : {}),'
    assert.ok(client.includes(handler))
    client = client.replace(handler, handler + `
            credentials: defaultProvider({ clientConfig: { requestHandler: new NodeHttpHandler() } }),`)
}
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
const events = readFileSync('observations.jsonl', 'utf8').trim().split('\n').map(line => JSON.parse(line))
if (process.env.PREFLIGHT === '1') console.log('Observed route', events.map(([route]) => route))
assert.deepEqual(events, mode === 'separate'
    ? [['direct', 'AssumeRoleWithWebIdentity']]
    : [['proxy', '192.0.2.2:8443']])

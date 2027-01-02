import { afterEach, describe, expect, test } from 'bun:test'
import { resolvePathname } from './request-path'
import { routeRequest } from './request-router'
import type { RouterContext } from './request-router'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseApiResponse } from '../../../test/api-response-body'
import type { ApiErrorResponse } from '../domain/api-response'
import { resetDiscoveredCommands } from '../domain/cli-command-registry'

afterEach(() => {
    resetDiscoveredCommands()
})

/** Route a request the way the HTTP server does: on its normalized path. */
async function route(
    req: IncomingMessage,
    res: ServerResponse,
    ctx: RouterContext
): Promise<boolean> {
    return routeRequest(req, res, ctx, resolvePathname(req.url ?? '/') ?? '/')
}

function createMockReq(
    method: string,
    url: string,
    headers: Record<string, string> = {},
    body?: string
): IncomingMessage {
    const listeners: Record<string, Array<(...args: unknown[]) => void>> = {}
    const req = {
        method,
        url,
        headers: { host: 'localhost:27124', ...headers },
        on(event: string, cb: (...args: unknown[]) => void) {
            const existing = listeners[event]
            if (existing) {
                existing.push(cb)
            } else {
                listeners[event] = [cb]
            }
            // Auto-emit data and end for POST body
            if (event === 'end') {
                queueMicrotask(() => {
                    const dataListeners = listeners['data']
                    if (body && dataListeners) {
                        for (const dataCb of dataListeners) {
                            dataCb(Buffer.from(body))
                        }
                    }
                    const endListeners = listeners['end']
                    if (endListeners) {
                        for (const endCb of endListeners) {
                            endCb()
                        }
                    }
                })
            }
            return req
        }
    }
    return req as unknown as IncomingMessage
}

function createMockRes(): {
    res: ServerResponse
    getStatusCode: () => number
    getBody: () => string
} {
    let statusCode = 0
    let body = ''

    const res = {
        writeHead(code: number, _hdrs?: Record<string, string>) {
            statusCode = code
            return res
        },
        setHeader(_name: string, _value: string) {
            return res
        },
        end(data?: string) {
            if (data) {
                body = data
            }
            return res
        }
    } as unknown as ServerResponse

    return {
        res,
        getStatusCode: () => statusCode,
        getBody: () => body
    }
}

function createContext(overrides?: Partial<RouterContext>): RouterContext {
    return {
        settings: {
            autoStart: true,
            port: 27124,
            bindAddress: '127.0.0.1',
            apiKeySecretName: '',
            legacySecretMigratedAt: '',
            requestTimeout: 30000,
            enableRestApi: true,
            enableMcp: true,
            allowDangerousCommands: false,
            blockedCommands: [],
            enableCors: false,
            defaultVault: ''
        },
        ownVault: 'My vault',
        cliStatus: {
            available: true,
            binaryPath: 'echo',
            version: '1.0.0',
            error: ''
        },
        ...overrides
    }
}

describe('routeRequest', () => {
    test('handles health endpoint', async () => {
        const req = createMockReq('GET', '/api/v1/health')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.ok).toBe(true)
        expect(body.command).toBe('health')
    })

    test('handles commands endpoint', async () => {
        const req = createMockReq('GET', '/api/v1/commands')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody()) as { ok: boolean; stdout: string }
        expect(body.ok).toBe(true)
        const commands = JSON.parse(body.stdout) as unknown[]
        expect(commands.length).toBeGreaterThan(0)
    })

    test('returns 404 for REST when disabled', async () => {
        const req = createMockReq('GET', '/api/v1/cli/version')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, enableRestApi: false }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(404)
    })

    test('returns 405 for unknown CLI command via GET (pass-through requires POST)', async () => {
        const req = createMockReq('GET', '/api/v1/cli/nonexistent')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(405)
    })

    test('passes through unknown CLI command via POST', async () => {
        const req = createMockReq('POST', '/api/v1/cli/nonexistent', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        // Should proceed to CLI execution (not 404 or 405)
        expect(getStatusCode()).not.toBe(404)
        expect(getStatusCode()).not.toBe(405)
    })

    test('returns 405 for wrong HTTP method', async () => {
        const req = createMockReq('DELETE', '/api/v1/cli/version')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(405)
    })

    test('allows POST as universal fallback', async () => {
        const req = createMockReq('POST', '/api/v1/cli/version', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).not.toBe(405)
    })

    test('returns 403 for blocked command', async () => {
        const req = createMockReq('GET', '/api/v1/cli/version')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, blockedCommands: ['version'] }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
    })

    test('returns 403 for dangerous command without opt-in', async () => {
        const req = createMockReq('POST', '/api/v1/cli/eval', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
    })

    test('returns 403 with descriptive error for each dangerous command', async () => {
        const dangerousCommands = [
            { command: 'eval', path: '/api/v1/cli/eval' },
            { command: 'restart', path: '/api/v1/cli/restart' },
            { command: 'reload', path: '/api/v1/cli/reload' },
            { command: 'devtools', path: '/api/v1/cli/devtools' },
            { command: 'command', path: '/api/v1/cli/command' },
            { command: 'plugins:restrict', path: '/api/v1/cli/plugins/restrict' },
            { command: 'dev:console', path: '/api/v1/cli/dev/console' },
            { command: 'dev:errors', path: '/api/v1/cli/dev/errors' },
            { command: 'dev:screenshot', path: '/api/v1/cli/dev/screenshot' },
            { command: 'dev:dom', path: '/api/v1/cli/dev/dom' },
            { command: 'dev:css', path: '/api/v1/cli/dev/css' },
            { command: 'dev:mobile', path: '/api/v1/cli/dev/mobile' },
            { command: 'dev:debug', path: '/api/v1/cli/dev/debug' },
            { command: 'dev:cdp', path: '/api/v1/cli/dev/cdp' }
        ]

        for (const { command, path } of dangerousCommands) {
            const req = createMockReq('POST', path, {}, '{}')
            const { res, getStatusCode, getBody } = createMockRes()
            const handled = await route(req, res, createContext())
            expect(handled).toBe(true)
            expect(getStatusCode()).toBe(403)
            const body = parseApiResponse<ApiErrorResponse>(getBody())
            expect(body.ok).toBe(false)
            expect(body.error).toContain('allowDangerousCommands')
            expect(body.error).toContain(command)
        }
    })

    test('allows dangerous commands when allowDangerousCommands is true', async () => {
        const dangerousPaths = [
            '/api/v1/cli/eval',
            '/api/v1/cli/restart',
            '/api/v1/cli/reload',
            '/api/v1/cli/devtools',
            '/api/v1/cli/command',
            '/api/v1/cli/plugins/restrict',
            '/api/v1/cli/dev/console',
            '/api/v1/cli/dev/dom'
        ]

        const ctx = createContext({
            settings: { ...createContext().settings, allowDangerousCommands: true }
        })

        for (const path of dangerousPaths) {
            const req = createMockReq('POST', path, {}, '{}')
            const { res, getStatusCode } = createMockRes()
            const handled = await route(req, res, ctx)
            expect(handled).toBe(true)
            // Should NOT be 403 - the command proceeds to execution
            expect(getStatusCode()).not.toBe(403)
        }
    })

    test('blocked command takes precedence over allowDangerousCommands', async () => {
        const req = createMockReq('POST', '/api/v1/cli/eval', {}, '{}')
        const { res, getStatusCode, getBody } = createMockRes()
        const ctx = createContext({
            settings: {
                ...createContext().settings,
                allowDangerousCommands: true,
                blockedCommands: ['eval']
            }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
        const body = parseApiResponse<ApiErrorResponse>(getBody())
        expect(body.error).toContain('blocked')
    })

    test('non-dangerous commands work regardless of allowDangerousCommands setting', async () => {
        const req = createMockReq('GET', '/api/v1/cli/version')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, allowDangerousCommands: false }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
    })

    test('dangerous GET commands are also blocked', async () => {
        // dev:console and dev:errors use GET
        const req = createMockReq('GET', '/api/v1/cli/dev/console')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
    })

    test('returns 503 when CLI is unavailable', async () => {
        const req = createMockReq('GET', '/api/v1/cli/version')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            cliStatus: {
                available: false,
                binaryPath: '',
                version: '',
                error: 'Not found'
            }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(503)
    })

    test('returns false for unmatched path', async () => {
        const req = createMockReq('GET', '/something-else')
        const { res } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(false)
    })

    test('executes CLI command and returns result', async () => {
        const req = createMockReq('GET', '/api/v1/cli/version')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.ok).toBe(true)
        expect(body.command).toBe('version')
        expect(body.stdout).toContain('version')
    })

    test('a request without a vault runs in the own vault, never in the last active one', async () => {
        const run = async (url: string, defaultVault = ''): Promise<unknown> => {
            const { res, getBody } = createMockRes()
            const ctx = createContext()
            await route(createMockReq('GET', url), res, {
                ...ctx,
                settings: { ...ctx.settings, defaultVault }
            })
            return parseApiResponse(getBody()).stdout
        }
        expect(await run('/api/v1/cli/version')).toContain('vault=My vault')
        expect(await run('/api/v1/cli/version', 'Home')).toContain('vault=Home')
        expect(await run('/api/v1/cli/version?vault=Work', 'Home')).toContain('vault=Work')
    })

    test('maps URL path to CLI command (property/set → property:set)', async () => {
        const req = createMockReq('POST', '/api/v1/cli/property/set', {}, '{}')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.command).toBe('property:set')
    })

    // ── Pass-through behavior ──────────────────────────────────────────────
    test('pass-through: unknown command via POST proceeds to execution', async () => {
        const req = createMockReq('POST', '/api/v1/cli/future/command', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        // Should not be 404 or 405 — proceeds to CLI execution
        expect(getStatusCode()).not.toBe(404)
        expect(getStatusCode()).not.toBe(405)
    })

    test('pass-through: unknown command via DELETE returns 405', async () => {
        const req = createMockReq('DELETE', '/api/v1/cli/future/command')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(405)
        const body = parseApiResponse<ApiErrorResponse>(getBody())
        expect(body.error).toContain('Only POST is accepted')
    })

    test('pass-through: unknown dangerous pattern requires allowDangerousCommands', async () => {
        const req = createMockReq('POST', '/api/v1/cli/dev/newfeature', {}, '{}')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
        const body = parseApiResponse<ApiErrorResponse>(getBody())
        expect(body.error).toContain('allowDangerousCommands')
    })

    test('pass-through: unknown dangerous command allowed with allowDangerousCommands', async () => {
        const req = createMockReq('POST', '/api/v1/cli/dev/newfeature', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, allowDangerousCommands: true }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).not.toBe(403)
        expect(getStatusCode()).not.toBe(404)
    })

    test('pass-through: unknown command respects blocked list', async () => {
        const req = createMockReq('POST', '/api/v1/cli/future/command', {}, '{}')
        const { res, getStatusCode, getBody } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, blockedCommands: ['future:command'] }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(403)
        const body = parseApiResponse<ApiErrorResponse>(getBody())
        expect(body.error).toContain('blocked')
    })

    test('pass-through: returns 503 when CLI is unavailable', async () => {
        const req = createMockReq('POST', '/api/v1/cli/future/command', {}, '{}')
        const { res, getStatusCode } = createMockRes()
        const ctx = createContext({
            cliStatus: {
                available: false,
                binaryPath: '',
                version: '',
                error: 'Not found'
            }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(503)
    })

    // ── Internal commands ───────────────────────────────────────────────
    test('cli-rest:rest-url returns REST API URL', async () => {
        const req = createMockReq('GET', '/api/v1/cli/cli-rest/rest-url')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.ok).toBe(true)
        expect(body.command).toBe('cli-rest:rest-url')
        expect(body.stdout).toBe('http://127.0.0.1:27124/api/v1')
    })

    test('cli-rest:mcp-url returns MCP server URL', async () => {
        const req = createMockReq('GET', '/api/v1/cli/cli-rest/mcp-url')
        const { res, getStatusCode, getBody } = createMockRes()
        const handled = await route(req, res, createContext())
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.ok).toBe(true)
        expect(body.command).toBe('cli-rest:mcp-url')
        expect(body.stdout).toBe('http://127.0.0.1:27124/mcp')
    })

    test('internal commands work even when CLI is unavailable', async () => {
        const req = createMockReq('GET', '/api/v1/cli/cli-rest/rest-url')
        const { res, getStatusCode, getBody } = createMockRes()
        const ctx = createContext({
            cliStatus: {
                available: false,
                binaryPath: '',
                version: '',
                error: 'Not found'
            }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.ok).toBe(true)
        expect(body.stdout).toBe('http://127.0.0.1:27124/api/v1')
    })

    test('internal commands reflect custom bind address and port', async () => {
        const req = createMockReq('GET', '/api/v1/cli/cli-rest/mcp-url')
        const { res, getStatusCode, getBody } = createMockRes()
        const ctx = createContext({
            settings: { ...createContext().settings, bindAddress: '0.0.0.0', port: 8080 }
        })
        const handled = await route(req, res, ctx)
        expect(handled).toBe(true)
        expect(getStatusCode()).toBe(200)
        const body = parseApiResponse(getBody())
        expect(body.stdout).toBe('http://0.0.0.0:8080/mcp')
    })
})

describe('command names that are really arguments', () => {
    // The CLI takes the first bare argument as the command, so with one of these
    // names the first flag would run instead, unseen by the command checks.
    for (const name of ['vault=V', '-x', '--flag', '', 'file=x:eval']) {
        test(`refuses "${name}"`, async () => {
            const { res, getStatusCode } = createMockRes()
            const req = createMockReq(
                'POST',
                `/api/v1/cli/${name}`,
                {},
                JSON.stringify({ flags: ['eval', 'code=1'] })
            )
            expect(await route(req, res, createContext())).toBe(true)
            expect(getStatusCode()).toBe(400)
        })
    }
})

describe('arguments that are not arguments', () => {
    const available = {
        cliStatus: { available: true, binaryPath: 'echo', version: '1', error: '' }
    }

    test('a dangerous command with a suffix is refused', async () => {
        const { res, getStatusCode } = createMockRes()
        await route(createMockReq('POST', '/api/v1/cli/eval/toString'), res, createContext())
        expect(getStatusCode()).toBe(403)
    })

    for (const query of ['flags=obsidian://new', 'obsidian://new?file=x', '--gpu-launcher=x']) {
        test(`GET refuses ${query}`, async () => {
            const { res, getStatusCode } = createMockRes()
            const req = createMockReq('GET', `/api/v1/cli/files?${query}`)
            await route(req, res, createContext(available))
            expect(getStatusCode()).toBe(400)
        })
    }

    test('POST refuses a flag that is not text', async () => {
        const { res, getStatusCode } = createMockRes()
        const body = JSON.stringify({ flags: [['eval']] })
        const req = createMockReq('POST', '/api/v1/cli/files', {}, body)
        await route(req, res, createContext(available))
        expect(getStatusCode()).toBe(400)
    })
})

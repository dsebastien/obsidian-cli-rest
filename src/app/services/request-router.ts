import type { IncomingMessage, ServerResponse } from 'node:http'
import type { CliAvailabilityResult } from './cli-availability-checker'
import { executeCli } from './cli-executor'
import { parseJsonBody, parseQueryString } from './request-parser'
import { API_PREFIX } from './request-path'
import { sendError, sendSuccess, sendJson, sendHtml } from './response-builder'
import {
    getCommandDefinition,
    getAllCommands,
    urlPathToCommand,
    isDangerousPattern,
    INTERNAL_COMMANDS
} from '../domain/cli-command-registry'
import { checkArguments, checkCommand } from '../domain/command-policy'
import { resolveTargetVault } from '../domain/target-vault'
import { generateOpenApiSpec, generateDocsHtml } from './openapi-generator'
import type { CliCommandDefinition } from '../domain/cli-command'
import type { PluginSettings } from '../types/plugin-settings.intf'

const CLI_PREFIX = `${API_PREFIX}/cli/`

export interface RouterContext {
    settings: PluginSettings
    /** Name of the vault this plugin runs in: the target when a request names none. */
    ownVault: string
    cliStatus: CliAvailabilityResult
    /**
     * Optional self-heal callback. If `cliStatus.available` is false when a
     * request arrives, the router calls this once and uses the returned
     * result for the request. Lets the system recover from a stale negative
     * detection without requiring the user to click "Recheck" in settings.
     */
    recheckCli?: () => Promise<CliAvailabilityResult>
}

/**
 * Route an incoming REST API request.
 * Returns true if the request was handled, false if not matched.
 *
 * `pathname` is the path the caller ran the API key check on (`resolvePathname`).
 * Do not derive it again from `req.url` here: the two must never differ.
 */
export async function routeRequest(
    req: IncomingMessage,
    res: ServerResponse,
    ctx: RouterContext,
    pathname: string
): Promise<boolean> {
    const method = req.method ?? 'GET'

    // Health check
    if (pathname === `${API_PREFIX}/health`) {
        sendSuccess(
            res,
            {
                command: 'health',
                exitCode: 0,
                stdout: JSON.stringify({
                    status: 'ok',
                    cli: {
                        available: ctx.cliStatus.available,
                        version: ctx.cliStatus.version,
                        binaryPath: ctx.cliStatus.binaryPath
                    },
                    server: {
                        port: ctx.settings.port,
                        bindAddress: ctx.settings.bindAddress,
                        restEnabled: ctx.settings.enableRestApi,
                        mcpEnabled: ctx.settings.enableMcp
                    }
                }),
                stderr: '',
                duration: 0
            },
            ctx.settings.enableCors
        )
        return true
    }

    // List commands
    if (pathname === `${API_PREFIX}/commands`) {
        const commands = getAllCommands().map((cmd) => ({
            command: cmd.command,
            httpMethod: cmd.httpMethod,
            category: cmd.category,
            dangerous: cmd.dangerous,
            description: cmd.description
        }))
        sendSuccess(
            res,
            {
                command: 'commands',
                exitCode: 0,
                stdout: JSON.stringify(commands),
                stderr: '',
                duration: 0
            },
            ctx.settings.enableCors
        )
        return true
    }

    // OpenAPI spec (JSON)
    if (pathname === `${API_PREFIX}/openapi.json`) {
        const baseUrl = `http://${ctx.settings.bindAddress}:${ctx.settings.port}`
        const spec = generateOpenApiSpec(baseUrl)
        sendJson(res, 200, spec, ctx.settings.enableCors)
        return true
    }

    // API docs (Scalar UI)
    if (pathname === `${API_PREFIX}/docs`) {
        const specUrl = `http://${ctx.settings.bindAddress}:${ctx.settings.port}${API_PREFIX}/openapi.json`
        const html = generateDocsHtml(specUrl)
        sendHtml(res, html, ctx.settings.enableCors)
        return true
    }

    // CLI command proxy
    if (pathname.startsWith(CLI_PREFIX)) {
        if (!ctx.settings.enableRestApi) {
            sendError(res, 404, 'REST API is disabled', ctx.settings.enableCors)
            return true
        }

        const commandPath = pathname.slice(CLI_PREFIX.length)
        const command = urlPathToCommand(commandPath)

        return await handleCliCommand(req, res, method, command, ctx)
    }

    return false
}

async function handleCliCommand(
    req: IncomingMessage,
    res: ServerResponse,
    method: string,
    command: string,
    ctx: RouterContext
): Promise<boolean> {
    const refusal = checkCommand(command, ctx.settings)
    if (refusal?.status === 400) {
        sendError(res, 400, refusal.message, ctx.settings.enableCors)
        return true
    }

    let def: CliCommandDefinition | undefined = getCommandDefinition(command)

    if (!def) {
        // Pass-through: allow unknown commands via POST only with safe defaults
        if (method !== 'POST') {
            sendError(
                res,
                405,
                `Method ${method} not allowed for unregistered command: ${command}. Only POST is accepted`,
                ctx.settings.enableCors
            )
            return true
        }
        def = {
            command,
            httpMethod: 'POST',
            category: 'discovered',
            dangerous: isDangerousPattern(command),
            description: `Unregistered CLI command: ${command}`
        }
    }

    // Check HTTP method (POST is always allowed as universal fallback)
    if (method !== 'POST' && method !== def.httpMethod) {
        sendError(
            res,
            405,
            `Method ${method} not allowed for ${command}. Use ${def.httpMethod} or POST`,
            ctx.settings.enableCors
        )
        return true
    }

    // Blocked or dangerous command
    if (refusal) {
        sendError(res, refusal.status, refusal.message, ctx.settings.enableCors)
        return true
    }

    // Handle internal commands (no CLI binary needed)
    if (INTERNAL_COMMANDS.has(command)) {
        return handleInternalCommand(res, command, ctx)
    }

    // Check CLI availability — self-heal first if a recheck callback is wired.
    // Initial detection happens at plugin startup, where Electron's
    // single-instance IPC can race with sibling plugin init and produce a
    // false-negative. Re-probing on first failing request typically resolves it.
    let cliStatus = ctx.cliStatus
    if (!cliStatus.available && ctx.recheckCli) {
        cliStatus = await ctx.recheckCli()
    }
    if (!cliStatus.available) {
        sendError(
            res,
            503,
            'Obsidian CLI is not available: ' + cliStatus.error,
            ctx.settings.enableCors
        )
        return true
    }

    // Parse request
    let params: Record<string, string>
    let flags: string[]
    let vault: string

    try {
        if (method === 'GET') {
            const parsed = parseQueryString(
                req.url ?? '/',
                `http://${req.headers['host'] ?? 'localhost'}`
            )
            params = parsed.params
            flags = parsed.flags
            vault = parsed.vault
        } else {
            const parsed = await parseJsonBody(req)
            params = parsed.params
            flags = parsed.flags
            vault = parsed.vault
        }
    } catch {
        sendError(res, 400, 'Malformed request body', ctx.settings.enableCors)
        return true
    }

    const invalid = checkArguments({ params, flags, vault })
    if (invalid) {
        sendError(res, 400, invalid, ctx.settings.enableCors)
        return true
    }

    vault = resolveTargetVault(vault, ctx.settings.defaultVault, ctx.ownVault)

    // Execute CLI command
    const result = await executeCli({
        command,
        params,
        flags,
        vault,
        binaryPath: cliStatus.binaryPath,
        timeout: ctx.settings.requestTimeout
    })

    if (result.exitCode === 0) {
        sendSuccess(
            res,
            {
                command,
                exitCode: result.exitCode,
                stdout: result.stdout,
                stderr: result.stderr,
                duration: result.duration
            },
            ctx.settings.enableCors
        )
    } else {
        sendError(
            res,
            422,
            `CLI command returned non-zero exit code: ${result.exitCode}`,
            ctx.settings.enableCors,
            {
                command,
                exitCode: result.exitCode,
                stdout: result.stdout,
                stderr: result.stderr,
                duration: result.duration
            }
        )
    }

    return true
}

function handleInternalCommand(res: ServerResponse, command: string, ctx: RouterContext): boolean {
    let stdout: string

    switch (command) {
        case 'cli-rest:rest-url':
            stdout = `http://${ctx.settings.bindAddress}:${ctx.settings.port}/api/v1`
            break
        case 'cli-rest:mcp-url':
            stdout = `http://${ctx.settings.bindAddress}:${ctx.settings.port}/mcp`
            break
        case 'cli-rest:docs-url':
            stdout = `http://${ctx.settings.bindAddress}:${ctx.settings.port}/api/v1/docs`
            break
        default:
            sendError(res, 500, `Unknown internal command: ${command}`, ctx.settings.enableCors)
            return true
    }

    sendSuccess(
        res,
        {
            command,
            exitCode: 0,
            stdout,
            stderr: '',
            duration: 0
        },
        ctx.settings.enableCors
    )
    return true
}

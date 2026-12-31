import { getCommandDefinition, isDangerousPattern } from './cli-command-registry'
import type { PluginSettings } from '../types/plugin-settings.intf'

/** Why a request is refused, with the HTTP status that says so. */
export interface CommandRefusal {
    status: 400 | 403
    message: string
}

/** The only `--` options that the CLI keeps. Electron would read any other one. */
const CLI_OPTIONS: ReadonlySet<string> = new Set([
    '--copy',
    '--help',
    '--json',
    '--md',
    '--tsv',
    '--csv'
])

/**
 * Whether an argument can be something else than a name for the CLI or Electron:
 * a switch (`--x`, `-x`, and `/x` on Windows) or a link. The CLI opens a last
 * argument that starts with `obsidian://` and ignores the command.
 */
function isSwitchOrLink(argument: string): boolean {
    return /^[-/]/.test(argument) || /^[^=]*:\/\//.test(argument)
}

/** Text without a NUL character, which a process argument cannot hold. */
function isText(value: unknown): value is string {
    return typeof value === 'string' && !value.includes('\0')
}

/** Free text, or a number, a boolean or a list of those (sent as `a,b`). */
function isParameterValue(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.every((item) => !Array.isArray(item) && isParameterValue(item))
    }
    return isText(value) || typeof value === 'number' || typeof value === 'boolean'
}

/** `a:b:c` gives `a:b:c`, `a:b` and `a`. */
function nameAndPrefixes(command: string): string[] {
    const parts = command.split(':')
    return parts.map((_, index) => parts.slice(0, parts.length - index).join(':'))
}

/**
 * Decide whether a command may run. REST and MCP must both call this first.
 *
 * The CLI does not only run exact names: it runs an unknown `X:flag` as `X` with
 * that flag. An unknown name is therefore checked with each name before a colon.
 * A name of another shape (`vault=X`, an option, empty) is refused, because the
 * CLI would take a later argument as the command.
 */
export function checkCommand(
    command: string,
    settings: Pick<PluginSettings, 'allowDangerousCommands' | 'blockedCommands'>
): CommandRefusal | null {
    if (!/^[^\s=]+$/.test(command) || isSwitchOrLink(command)) {
        return { status: 400, message: `Invalid command name: ${command}` }
    }

    const known = getCommandDefinition(command) !== undefined
    // The CLI opens a last argument that is the path of a file, whatever the command.
    if (!known && /[/\\\0]/.test(command)) {
        return { status: 400, message: `Invalid command name: ${command}` }
    }

    const names = known ? [command] : nameAndPrefixes(command)
    if (names.some((name) => settings.blockedCommands.includes(name))) {
        return { status: 403, message: `Command is blocked: ${command}` }
    }
    const dangerous = names.some(
        (name) => getCommandDefinition(name)?.dangerous ?? isDangerousPattern(name)
    )
    if (dangerous && !settings.allowDangerousCommands) {
        return {
            status: 403,
            message: `Dangerous command requires allowDangerousCommands setting: ${command}`
        }
    }
    return null
}

/**
 * Check the arguments of a request, as received. Returns what is wrong, or null.
 * Parameter values are free text: they always follow `name=`.
 */
export function checkArguments(request: {
    params: unknown
    flags: unknown
    vault: unknown
}): string | null {
    const { params, flags, vault } = request
    if (!isText(vault)) {
        return 'Invalid vault: expected text'
    }
    if (typeof params !== 'object' || params === null || Array.isArray(params)) {
        return 'Invalid params: expected an object'
    }
    if (!Array.isArray(flags)) {
        return 'Invalid flags: expected a list'
    }
    for (const [name, value] of Object.entries(params)) {
        if (!isText(name) || !/^[^\s=]+$/.test(name) || isSwitchOrLink(name)) {
            return `Invalid parameter name: ${name}`
        }
        if (!isParameterValue(value)) {
            return `Invalid value for the parameter: ${name}`
        }
    }
    for (const flag of flags as unknown[]) {
        const valid =
            isText(flag) &&
            (CLI_OPTIONS.has(flag) || (/^[^\s=/\\]+(=|$)/.test(flag) && !isSwitchOrLink(flag)))
        if (!valid) {
            return `Invalid flag: ${JSON.stringify(flag)}`
        }
    }
    return null
}

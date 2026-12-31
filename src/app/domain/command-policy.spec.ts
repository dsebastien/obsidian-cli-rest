import { afterEach, describe, expect, test } from 'bun:test'
import { checkArguments, checkCommand } from './command-policy'
import { mergeDiscoveredCommands, resetDiscoveredCommands } from './cli-command-registry'

const strict = { allowDangerousCommands: false, blockedCommands: ['delete'] }
const open = { allowDangerousCommands: true, blockedCommands: ['delete'] }

afterEach(() => {
    resetDiscoveredCommands()
})

describe('checkCommand', () => {
    for (const name of [
        '',
        'vault=V',
        '-x',
        '--flag',
        '/x',
        'a b',
        'a\neval',
        'obsidian://new',
        'C:/a.md',
        'a\\b.md',
        'a\0'
    ]) {
        test(`refuses ${JSON.stringify(name)} as a name`, () => {
            expect(checkCommand(name, open)?.status).toBe(400)
        })
    }

    // The CLI runs an unknown `X:flag` as `X` with that flag.
    for (const name of ['eval', 'eval:toString', 'command:constructor', 'plugins:restrict:off']) {
        test(`needs allowDangerousCommands for ${name}`, () => {
            expect(checkCommand(name, strict)?.status).toBe(403)
            expect(checkCommand(name, open)).toBeNull()
        })
    }

    test('a blocked command stays blocked with a suffix', () => {
        expect(checkCommand('delete', open)?.status).toBe(403)
        expect(checkCommand('delete:permanent', open)?.status).toBe(403)
        expect(checkCommand('delete:a:b', open)?.status).toBe(403)
    })

    test('a known command is not blocked by the name before its colon', () => {
        const settings = { allowDangerousCommands: false, blockedCommands: ['plugin'] }
        expect(checkCommand('plugin:enable', settings)).toBeNull()
        expect(checkCommand('plugin', settings)?.status).toBe(403)
    })

    test('ordinary, unknown and discovered commands pass', () => {
        mergeDiscoveredCommands([
            {
                command: 'my-plugin:api[Tool]:',
                httpMethod: 'POST',
                category: 'discovered',
                dangerous: false,
                description: 'x'
            }
        ])
        for (const name of ['read', 'property:set', 'other-plugin:run', 'my-plugin:api[Tool]:']) {
            expect(checkCommand(name, strict)).toBeNull()
        }
    })
})

describe('checkArguments', () => {
    const none = { params: {}, flags: [], vault: '' }

    const refusedFlags: unknown[] = [
        'obsidian://new?file=x',
        'OBSIDIAN://new',
        'https://example.com',
        '--gpu-launcher=x',
        '--no-sandbox',
        '-x',
        '/x',
        'C:\\notes\\a.md',
        'C:/notes/a.md',
        './a.md',
        'a\0',
        '',
        ' eval',
        { toString: 1 },
        ['eval'],
        5
    ]
    for (const flag of refusedFlags) {
        test(`refuses the flag ${JSON.stringify(flag)}`, () => {
            expect(checkArguments({ ...none, flags: [flag] })).toContain('Invalid flag')
        })
    }

    for (const key of ['obsidian://new?file', '--gpu-launcher', '/x', '-x', '', 'a=b']) {
        test(`refuses the parameter name ${JSON.stringify(key)}`, () => {
            expect(checkArguments({ ...none, params: { [key]: 'x' } })).toContain(
                'Invalid parameter name'
            )
        })
    }

    test('refuses values that are not text, numbers or booleans', () => {
        expect(checkArguments({ ...none, params: { a: [['x']] } })).toContain('Invalid value')
        expect(checkArguments({ ...none, params: { a: null } })).toContain('Invalid value')
        expect(checkArguments({ ...none, params: { a: 'x\0' } })).toContain('Invalid value')
        expect(checkArguments({ ...none, params: ['x'] })).toContain('params')
        expect(checkArguments({ ...none, flags: 'eval' })).toContain('flags')
        expect(checkArguments({ ...none, vault: ['V'] })).toContain('vault')
    })

    test('ordinary requests pass, whatever the values hold', () => {
        expect(
            checkArguments({
                params: {
                    path: 'a/b c.md',
                    content: '--x\nobsidian://y',
                    url: 'https://x',
                    line: 5,
                    done: true,
                    tags: ['a', 'b']
                },
                flags: ['total', 'verbose', '--copy', '--json', 'path=x y.md'],
                vault: 'My Vault'
            })
        ).toBeNull()
    })
})

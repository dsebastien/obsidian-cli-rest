import { describe, expect, test } from 'bun:test'
import { resolveTargetVault } from './target-vault'

describe('resolveTargetVault', () => {
    test('a named vault wins', () => {
        expect(resolveTargetVault('Work', 'Home', 'Own')).toBe('Work')
    })
    test('then the default vault of the settings', () => {
        expect(resolveTargetVault(undefined, 'Home', 'Own')).toBe('Home')
        expect(resolveTargetVault('', 'Home', 'Own')).toBe('Home')
    })
    test('then the vault the plugin runs in, never the last active window', () => {
        expect(resolveTargetVault(undefined, '', 'Own')).toBe('Own')
        expect(resolveTargetVault('', '', 'Own')).toBe('Own')
    })
})

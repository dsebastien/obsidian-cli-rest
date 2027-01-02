/**
 * Choose the vault a command runs in. Without a `vault=` argument, the Obsidian
 * CLI takes the window that was active last, which can be another open vault.
 * So a request without a vault goes to the configured default vault, and
 * without one to the vault this plugin runs in. The result is never empty.
 */
export function resolveTargetVault(
    requested: string | undefined,
    defaultVault: string,
    ownVault: string
): string {
    return requested || defaultVault || ownVault
}

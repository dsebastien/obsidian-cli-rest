import { URL } from 'node:url'

export const API_PREFIX = '/api/v1'

/** The only paths that answer without an API key. Compared exactly. */
const PUBLIC_PATHS: ReadonlySet<string> = new Set([
    `${API_PREFIX}/health`,
    `${API_PREFIX}/commands`,
    `${API_PREFIX}/docs`,
    `${API_PREFIX}/openapi.json`
])

/**
 * The normalized path of a request target, or null when it is not a valid URL.
 *
 * Resolve the path once per request and use the result for both the API key
 * check and the routing. A check on the raw target can disagree with the router:
 * `/api/v1/commands/../cli/file` starts like a public endpoint and resolves to a
 * protected one.
 */
export function resolvePathname(requestTarget: string): string | null {
    try {
        return new URL(requestTarget, 'http://localhost').pathname
    } catch {
        return null
    }
}

/** Whether a normalized path answers without an API key. */
export function isPublicPath(pathname: string): boolean {
    return PUBLIC_PATHS.has(pathname)
}

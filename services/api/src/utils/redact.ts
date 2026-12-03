/**
 * Redacts credentials inside URLs (such as mysql://user:pass@host:4000/db)
 * so database passwords and tokens are never written to logs.
 */
export function redactSecrets(input: string): string {
  return input.replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^:\s/@]+):([^@\s/]+)@/g, "$1***:***@");
}

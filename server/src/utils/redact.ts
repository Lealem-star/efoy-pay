/**
 * Redacts credentials inside URLs (such as mysql://user:pass@host:4000/db)
 * and Bearer authorization tokens so secrets are never written to logs.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^:\s/@]+):([^@\s/]+)@/g, "$1***:***@")
    .replace(/Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, "Bearer ***");
}

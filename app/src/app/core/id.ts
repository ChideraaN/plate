/**
 * A random id. crypto.randomUUID() only exists on https and localhost, so it is
 * missing when testing on a phone over Wi-Fi. getRandomValues() works everywhere.
 */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

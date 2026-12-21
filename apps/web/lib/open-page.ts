/**
 * Leaves for a page of the product with a full page load. After a change of user or of business, it
 * drops everything the browser holds of the previous one: Next's client cache would otherwise
 * still show pages of the other business.
 */
export function openPage(path: string): void {
  globalThis.location.assign(path)
}

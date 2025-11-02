/**
 * Helper functions for extracting data dependencies from interpolations
 */

/**
 * Extract all base data-ids referenced in an interpolation string or object
 * Returns a set of base data-ids (without indices or properties)
 */
export function extractDataIds(data: any): Set<string> {
  const dataIds = new Set<string>();

  function extractFromValue(value: any) {
    if (typeof value === 'string') {
      // Match ${data-id} patterns
      const matches = value.matchAll(/\$\{([^}]+)\}/g);
      for (const match of matches) {
        const path = match[1];
        // Extract base data-id (everything before [ or .)
        const baseMatch = path.match(/^([^\[]+)/);
        if (baseMatch) {
          dataIds.add(baseMatch[1]);
        }
      }
    } else if (Array.isArray(value)) {
      value.forEach(extractFromValue);
    } else if (value && typeof value === 'object') {
      // Check for branch condition variable references: { var: "data-id" }
      if (value.var && typeof value.var === 'string') {
        dataIds.add(value.var);
      }
      Object.values(value).forEach(extractFromValue);
    }
  }

  extractFromValue(data);
  return dataIds;
}

/**
 * Check if a data-id matches a write-data-id pattern
 * Used to determine if a data dependency is being written by a queue entry
 */
export function isDataIdPending(
  dataId: string,
  writeDataId: string | undefined
): boolean {
  if (!writeDataId) return false;
  
  // Extract base from both
  const baseMatch = dataId.match(/^([^\[]+)/);
  const writeBaseMatch = writeDataId.match(/^([^\[]+)/);
  
  if (!baseMatch || !writeBaseMatch) return false;
  
  return baseMatch[1] === writeBaseMatch[1];
}


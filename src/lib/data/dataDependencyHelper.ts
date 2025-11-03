/**
 * Helper functions for extracting data dependencies from interpolations
 */

/**
 * Extract base data-id from a path string (handles .last, .first, indices, and properties)
 * Examples:
 * - "name.last" → "name"
 * - "name.last.value" → "name"
 * - "name[0]" → "name"
 * - "name.field" → "name"
 * - "name" → "name"
 */
function extractBaseDataId(path: string): string {
  if (path.includes('.last.')) {
    return path.split('.last.')[0];
  } else if (path.includes('.first.')) {
    return path.split('.first.')[0];
  } else if (path.endsWith('.last')) {
    return path.slice(0, -5); // remove .last
  } else if (path.endsWith('.first')) {
    return path.slice(0, -6); // remove .first
  } else if (path.includes('[')) {
    return path.split('[')[0];
  } else if (path.includes('.')) {
    // Simple nested property: dataId.field → dataId
    return path.split('.')[0];
  }
  return path;
}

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
        const baseDataId = extractBaseDataId(path);
        if (baseDataId) {
          dataIds.add(baseDataId);
        }
      }
    } else if (Array.isArray(value)) {
      value.forEach(extractFromValue);
    } else if (value && typeof value === 'object') {
      // Check for branch condition variable references: { var: "data-id" }
      // Extract base data-id from the variable path (e.g., "journal-analysis.last.sentiment" → "journal-analysis")
      if (value.var && typeof value.var === 'string') {
        const baseDataId = extractBaseDataId(value.var);
        if (baseDataId) {
          dataIds.add(baseDataId);
        }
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


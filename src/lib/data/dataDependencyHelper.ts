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
        // Extract base data-id: everything before [ or . (including special .last or .first)
        // Handle patterns like:
        // - name.last → name
        // - name.last.value → name
        // - name[0] → name
        // - name.field → name
        let baseDataId = path;
        if (path.includes('.last.')) {
          baseDataId = path.split('.last.')[0];
        } else if (path.includes('.first.')) {
          baseDataId = path.split('.first.')[0];
        } else if (path.endsWith('.last')) {
          baseDataId = path.slice(0, -5); // remove .last
        } else if (path.endsWith('.first')) {
          baseDataId = path.slice(0, -6); // remove .first
        } else if (path.includes('[')) {
          baseDataId = path.split('[')[0];
        } else if (path.includes('.')) {
          // Simple nested property: dataId.field → dataId
          baseDataId = path.split('.')[0];
        }
        
        if (baseDataId) {
          dataIds.add(baseDataId);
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


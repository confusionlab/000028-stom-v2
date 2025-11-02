import type { DataId } from "../types";

export interface InterpolationResult {
  absolutePath: string;
  resolvedValue: any;
}

/**
 * Resolve interpolation path to absolute path and value
 * Examples:
 * - `${data-id}` → entire array
 * - `${data-id[0]}` → first element
 * - `${data-id[1..3]}` → range 1-3
 * - `${data-id.last.feeling}` → last item's feeling property
 * - `${data-id.first.field}` → first item's field property
 */
export function resolveInterpolation(
  interpolation: string,
  dataValue: any
): InterpolationResult {
  // Extract the data-id from the interpolation string
  const match = interpolation.match(/\$\{([^}]+)\}/);
  if (!match) {
    throw new Error(`Invalid interpolation format: ${interpolation}`);
  }

  const path = match[1];
  
  // Handle different path formats
  if (!path.includes('[') && !path.includes('.last') && !path.includes('.first')) {
    // Simple array reference: return entire data value
    return {
      absolutePath: interpolation,
      resolvedValue: dataValue,
    };
  }

  // Handle indexed access [N] or [N].property
  const indexedMatch = path.match(/^([^\[]+)\[(\d+)\](?:\.(.+))?$/);
  if (indexedMatch) {
    const [, dataId, index, propertyPath] = indexedMatch;
    const idx = parseInt(index, 10);
    
    if (!Array.isArray(dataValue)) {
      throw new Error(`Data value for ${dataId} is not an array`);
    }
    
    const item = dataValue[idx];
    
    if (propertyPath) {
      // Access nested property on the array item
      const propertyParts = propertyPath.split('.');
      let currentValue = item;
      let currentPath = `${dataId}[${idx}]`;
      
      for (const prop of propertyParts) {
        if (currentValue === undefined || currentValue === null) {
          throw new Error(`Cannot access property '${prop}' on undefined/null at path '${currentPath}'`);
        }
        currentValue = currentValue[prop];
        currentPath = `${currentPath}.${prop}`;
      }
      
      return {
        absolutePath: currentPath,
        resolvedValue: currentValue,
      };
    }
    
    return {
      absolutePath: `${dataId}[${idx}]`,
      resolvedValue: item,
    };
  }

  // Handle range access [N..M]
  const rangeMatch = path.match(/^([^\[]+)\[(\d+)\.\.(\d+)\]$/);
  if (rangeMatch) {
    const [, dataId, startStr, endStr] = rangeMatch;
    const start = parseInt(startStr, 10);
    const end = parseInt(endStr, 10);
    
    if (!Array.isArray(dataValue)) {
      throw new Error(`Data value for ${dataId} is not an array`);
    }
    
    return {
      absolutePath: `${dataId}[${start}..${end}]`,
      resolvedValue: dataValue.slice(start, end + 1),
    };
  }

  // Handle .last.property (supports nested paths like name.last.value.subvalue)
  const lastMatch = path.match(/^([^.]+)\.last(?:\.(.+))?$/);
  if (lastMatch) {
    const [, dataId, property] = lastMatch;
    
    if (!Array.isArray(dataValue) || dataValue.length === 0) {
      throw new Error(`Data value for ${dataId} is not a non-empty array`);
    }
    
    const lastItem = dataValue[dataValue.length - 1];
    const lastIndex = dataValue.length - 1;
    
    if (property) {
      // Handle nested property access (e.g., value.subvalue)
      const propertyParts = property.split('.');
      let currentValue = lastItem;
      let currentPath = `${dataId}[${lastIndex}]`;
      
      for (const prop of propertyParts) {
        if (currentValue === undefined || currentValue === null) {
          throw new Error(`Cannot access property '${prop}' on undefined/null at path '${currentPath}'`);
        }
        currentValue = currentValue[prop];
        currentPath = `${currentPath}.${prop}`;
      }
      
      return {
        absolutePath: currentPath,
        resolvedValue: currentValue,
      };
    }
    
    return {
      absolutePath: `${dataId}[${lastIndex}]`,
      resolvedValue: lastItem,
    };
  }

  // Handle .first.property (supports nested paths like name.first.value.subvalue)
  const firstMatch = path.match(/^([^.]+)\.first(?:\.(.+))?$/);
  if (firstMatch) {
    const [, dataId, property] = firstMatch;
    
    if (!Array.isArray(dataValue) || dataValue.length === 0) {
      throw new Error(`Data value for ${dataId} is not a non-empty array`);
    }
    
    const firstItem = dataValue[0];
    
    if (property) {
      // Handle nested property access (e.g., value.subvalue)
      const propertyParts = property.split('.');
      let currentValue = firstItem;
      let currentPath = `${dataId}[0]`;
      
      for (const prop of propertyParts) {
        if (currentValue === undefined || currentValue === null) {
          throw new Error(`Cannot access property '${prop}' on undefined/null at path '${currentPath}'`);
        }
        currentValue = currentValue[prop];
        currentPath = `${currentPath}.${prop}`;
      }
      
      return {
        absolutePath: currentPath,
        resolvedValue: currentValue,
      };
    }
    
    return {
      absolutePath: `${dataId}[0]`,
      resolvedValue: firstItem,
    };
  }

  // Handle nested property access
  const parts = path.split('.');
  let currentValue = dataValue;
  let currentPath = parts[0];
  
  for (let i = 1; i < parts.length; i++) {
    if (currentValue === undefined || currentValue === null) {
      throw new Error(`Cannot access property '${parts[i]}' on undefined/null at path '${currentPath}'`);
    }
    currentValue = currentValue[parts[i]];
    currentPath = `${currentPath}.${parts[i]}`;
  }
  
  return {
    absolutePath: path,
    resolvedValue: currentValue,
  };
}

/**
 * Recursively resolve all interpolation references in an object
 */
export function resolveAllInterpolations(
  data: any,
  dataMap: Map<string, any>
): any {
  if (typeof data === 'string') {
    // Check if string contains any interpolation patterns
    const interpolationRegex = /\$\{([^}]+)\}/g;
    const matches = Array.from(data.matchAll(interpolationRegex));
    
    if (matches.length === 0) {
      // No interpolations found, return as-is
      return data;
    }
    
    // If the entire string is a single interpolation (exact match), resolve it directly
    if (matches.length === 1 && data.startsWith('${') && data.endsWith('}')) {
      const match = matches[0];
      const path = match[1];
      const dataId = path.split(/[\[\.]/)[0]; // Extract base data-id
      const dataValue = dataMap.get(dataId);
      
      if (dataValue === undefined) {
        throw new Error(`Data not found for interpolation: ${data}`);
      }
      
      return resolveInterpolation(data, dataValue).resolvedValue;
    }
    
    // String contains interpolations mixed with other text - replace each interpolation
    let resolvedString = data;
    
    // Process matches in reverse order to preserve indices during replacement
    for (let i = matches.length - 1; i >= 0; i--) {
      const match = matches[i];
      const fullMatch = match[0]; // e.g., "${name.last.value}"
      const path = match[1]; // e.g., "name.last.value"
      const dataId = path.split(/[\[\.]/)[0]; // Extract base data-id
      const dataValue = dataMap.get(dataId);
      
      if (dataValue === undefined) {
        throw new Error(`Data not found for interpolation: ${fullMatch}`);
      }
      
      const resolved = resolveInterpolation(fullMatch, dataValue).resolvedValue;
      
      // Convert resolved value to string (handle objects/arrays by stringifying)
      let replacementValue: string;
      if (resolved === null || resolved === undefined) {
        replacementValue = '';
      } else if (typeof resolved === 'object') {
        // For objects/arrays, stringify (users can format in templates if needed)
        replacementValue = JSON.stringify(resolved);
      } else {
        replacementValue = String(resolved);
      }
      
      // Replace the interpolation pattern with the resolved value
      resolvedString = resolvedString.substring(0, match.index!) + 
                      replacementValue + 
                      resolvedString.substring(match.index! + fullMatch.length);
    }
    
    return resolvedString;
  }

  if (Array.isArray(data)) {
    return data.map(item => resolveAllInterpolations(item, dataMap));
  }

  if (data && typeof data === 'object') {
    const resolved: any = {};
    for (const [key, value] of Object.entries(data)) {
      resolved[key] = resolveAllInterpolations(value, dataMap);
    }
    return resolved;
  }

  return data;
}


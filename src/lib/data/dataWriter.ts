import type { DataId, NodeInstanceId, SessionId } from "../types";
import { useAppendData } from "../stores/dataKVStore";
import { nanoid } from "nanoid";

export class DataWriter {
  constructor(private sessionId: SessionId, private appendData: any) {}

  async writeData(
    dataId: DataId,
    schemaRef: string,
    nodeInstanceId: NodeInstanceId,
    data: any
  ): Promise<DataId> {
    // TODO: Add schema validation here using ajv
    // For now, just append the data
    
    const absolutePath = this.convertRelativeToAbsolute(dataId);
    
    await this.appendData({
      sessionId: this.sessionId,
      dataId: absolutePath,
      schemaRef,
      nodeInstanceId,
      data,
    });

    return absolutePath;
  }

  convertRelativeToAbsolute(dataId: DataId): DataId {
    // If it contains .last or .first, we need to resolve to absolute index
    // For now, return as-is. In full implementation, this would resolve references
    return dataId;
  }

  // This will be called by processors after data is read to get the absolute path
  getAbsolutePathForRelative(relativeDataId: DataId, dataValue: any): DataId {
    // Extract the base data-id
    const baseMatch = relativeDataId.match(/^([^\[]+)/);
    if (!baseMatch) {
      return relativeDataId;
    }
    
    const baseDataId = baseMatch[1];
    
    // Handle .last
    if (relativeDataId.includes('.last')) {
      if (Array.isArray(dataValue) && dataValue.length > 0) {
        const lastIndex = dataValue.length - 1;
        return `${baseDataId}[${lastIndex}]`;
      }
    }
    
    // Handle .first
    if (relativeDataId.includes('.first')) {
      if (Array.isArray(dataValue) && dataValue.length > 0) {
        return `${baseDataId}[0]`;
      }
    }
    
    return relativeDataId;
  }
}


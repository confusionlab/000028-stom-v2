import type { DataId, NodeInstanceId, SessionId } from "../types";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

export interface DataWriterOptions {
  getSchema?: (schemaRef: string) => Promise<any>;
  getDataMap?: () => Map<string, any[]>;
}

export class DataWriter {
  private getSchema?: (schemaRef: string) => Promise<any>;
  private getDataMap?: () => Map<string, any[]>;

  constructor(
    private sessionId: SessionId,
    private appendData: any,
    options: DataWriterOptions = {}
  ) {
    this.getSchema = options.getSchema;
    this.getDataMap = options.getDataMap;
  }

  async writeData(
    dataId: DataId,
    schemaRef: string,
    nodeInstanceId: NodeInstanceId,
    data: any
  ): Promise<DataId> {
    // Validate against schema if available
    if (this.getSchema) {
      try {
        const schema = await this.getSchema(schemaRef);
        if (schema) {
          const validate = ajv.compile(schema);
          const valid = validate(data);
          if (!valid) {
            throw new Error(
              `Schema validation failed for ${schemaRef}: ${JSON.stringify(validate.errors)}`
            );
          }
        }
      } catch (error) {
        // If schema not found or validation fails, throw error
        throw error;
      }
    }

    // Convert relative to absolute path
    const absolutePath = await this.convertRelativeToAbsolute(dataId);
    
    await this.appendData({
      sessionId: this.sessionId,
      dataId: absolutePath,
      schemaRef,
      nodeInstanceId,
      data,
    });

    return absolutePath;
  }

  async convertRelativeToAbsolute(dataId: DataId): Promise<DataId> {
    // If it contains .last or .first, we need to resolve to absolute index
    if (!dataId.includes(".last") && !dataId.includes(".first")) {
      return dataId;
    }

    if (!this.getDataMap) {
      // No data map access, return as-is (will be handled by interpolation helper)
      return dataId;
    }

    const dataMap = this.getDataMap();
    
    // Extract base data-id
    const baseMatch = dataId.match(/^([^\[]+)/);
    if (!baseMatch) {
      return dataId;
    }

    const baseDataId = baseMatch[1];
    const dataValue = dataMap.get(baseDataId);

    if (!Array.isArray(dataValue) || dataValue.length === 0) {
      throw new Error(`Cannot resolve relative path: ${dataId} - data not found or empty`);
    }

    // Handle .last
    if (dataId.includes(".last")) {
      const lastIndex = dataValue.length - 1;
      const rest = dataId.replace(`${baseDataId}.last`, "");
      return `${baseDataId}[${lastIndex}]${rest}`;
    }

    // Handle .first
    if (dataId.includes(".first")) {
      const rest = dataId.replace(`${baseDataId}.first`, "");
      return `${baseDataId}[0]${rest}`;
    }

    return dataId;
  }

  // This will be called by processors after data is read to get the absolute path
  async getAbsolutePathForRelative(relativeDataId: DataId, dataValue: any): Promise<DataId> {
    // If no relative markers, return as-is
    if (!relativeDataId.includes('.last') && !relativeDataId.includes('.first')) {
      return relativeDataId;
    }

    // Extract the base data-id
    const baseMatch = relativeDataId.match(/^([^\[]+)/);
    if (!baseMatch) {
      return relativeDataId;
    }
    
    const baseDataId = baseMatch[1];
    
    if (!Array.isArray(dataValue) || dataValue.length === 0) {
      throw new Error(`Cannot resolve relative path: ${relativeDataId} - data not found or empty`);
    }
    
    // Handle .last
    if (relativeDataId.includes('.last')) {
      const lastIndex = dataValue.length - 1;
      const rest = relativeDataId.replace(`${baseDataId}.last`, "");
      return `${baseDataId}[${lastIndex}]${rest}`;
    }
    
    // Handle .first
    if (relativeDataId.includes('.first')) {
      const rest = relativeDataId.replace(`${baseDataId}.first`, "");
      return `${baseDataId}[0]${rest}`;
    }
    
    return relativeDataId;
  }
}


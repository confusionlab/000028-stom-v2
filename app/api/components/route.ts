import { NextResponse } from "next/server";
import { readdir, readFile } from "fs/promises";
import { join } from "path";

export async function GET() {
  try {
    const registryDir = join(process.cwd(), "src", "components", "registry");
    const files = await readdir(registryDir);
    
    const jsonFiles = files.filter((file) => file.endsWith(".json"));
    
    const components = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = join(registryDir, file);
        const fileContent = await readFile(filePath, "utf-8");
        return JSON.parse(fileContent);
      })
    );
    
    return NextResponse.json(components);
  } catch (error) {
    console.error("Error fetching components:", error);
    return NextResponse.json(
      { error: "Failed to fetch components" },
      { status: 500 }
    );
  }
}


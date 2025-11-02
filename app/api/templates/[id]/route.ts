import { NextResponse } from "next/server";
import { readdir, readFile } from "fs/promises";
import { join } from "path";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> } | { params: { id: string } }
) {
  try {
    // Handle params as Promise (Next.js 15+) or direct object
    const params = context.params;
    const resolvedParams = params instanceof Promise ? await params : params;
    const templateId = resolvedParams.id;
    
    if (!templateId) {
      return NextResponse.json(
        { error: "Template ID is required" },
        { status: 400 }
      );
    }
    
    const templatesDir = join(process.cwd(), "src", "templates");
    const files = await readdir(templatesDir);
    
    const jsonFiles = files.filter((file) => file.endsWith(".json"));
    
    // Find the template file that matches the ID
    for (const file of jsonFiles) {
      const filePath = join(templatesDir, file);
      const fileContent = await readFile(filePath, "utf-8");
      const template = JSON.parse(fileContent);
      
      // Check if the node-map-id matches
      if (template["node-map-id"] === templateId) {
        return NextResponse.json(template);
      }
    }
    
    // If not found by node-map-id, try matching filename
    const filenameMatch = jsonFiles.find(
      (file) => file.replace(".json", "") === templateId || 
                file.replace(".json", "") === templateId.replace(/-1$/, "")
    );
    
    if (filenameMatch) {
      const filePath = join(templatesDir, filenameMatch);
      const fileContent = await readFile(filePath, "utf-8");
      const template = JSON.parse(fileContent);
      return NextResponse.json(template);
    }
    
    return NextResponse.json(
      { error: `Template not found: ${templateId}` },
      { status: 404 }
    );
  } catch (error) {
    console.error("Error fetching template:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    console.error("Stack trace:", stack);
    return NextResponse.json(
      { error: "Failed to fetch template", details: errorMessage },
      { status: 500 }
    );
  }
}

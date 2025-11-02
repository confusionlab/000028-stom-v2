import { NextResponse } from "next/server";
import { readdir, readFile } from "fs/promises";
import { join } from "path";

interface TemplateMetadata {
  id: string;
  name: string;
  description: string;
  icon: string;
}

// Map template titles to icons
const getIconForTemplate = (title: string): string => {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes("simple") || lowerTitle.includes("basic")) return "🎯";
  if (lowerTitle.includes("journal")) return "📝";
  if (lowerTitle.includes("branch")) return "🌳";
  if (lowerTitle.includes("loop")) return "🔄";
  return "📄";
};

export async function GET() {
  try {
    const templatesDir = join(process.cwd(), "src", "templates");
    const files = await readdir(templatesDir);
    
    const jsonFiles = files.filter((file) => file.endsWith(".json"));
    
    const templates: TemplateMetadata[] = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = join(templatesDir, file);
        const fileContent = await readFile(filePath, "utf-8");
        const template = JSON.parse(fileContent);
        
        const title = template.metadata?.title || template["node-map-id"] || "Untitled";
        const description = template.metadata?.description || `Template: ${title}`;
        const icon = template.metadata?.icon || getIconForTemplate(title);
        
        return {
          id: template["node-map-id"] || file.replace(".json", ""),
          name: title,
          description: description,
          icon: icon,
        };
      })
    );
    
    return NextResponse.json(templates);
  } catch (error) {
    console.error("Error fetching templates:", error);
    return NextResponse.json(
      { error: "Failed to fetch templates" },
      { status: 500 }
    );
  }
}


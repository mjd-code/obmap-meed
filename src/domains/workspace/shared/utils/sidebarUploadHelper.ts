import type { SidebarNode } from "@/domains/workspace/shared/hooks/useWorkspaceSidebarController";

function inferMediaType(file: File): "image" | "audio" | "video" | "pdf" | "epub" {
  const lower = file.name.toLowerCase();
  if (file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|flac)$/.test(lower)) {
    return "audio";
  }
  if (file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv|avi)$/.test(lower)) {
    return "video";
  }
  if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
    return "pdf";
  }
  if (file.type === "application/epub+zip" || lower.endsWith(".epub")) {
    return "epub";
  }
  return "image";
}

function resolveUploadPlacement(
  nodes: SidebarNode[],
  selectedNode: SidebarNode | null,
): { targetParentId: string | null; targetDepth: number } {
  if (!selectedNode) return { targetParentId: null, targetDepth: 0 };
  if (selectedNode.type === "folder") {
    return { targetParentId: selectedNode.id, targetDepth: selectedNode.depth + 1 };
  }
  if (selectedNode.parentId) {
    const parentFolder = nodes.find((n) => n.id === selectedNode.parentId);
    return {
      targetParentId: selectedNode.parentId,
      targetDepth: parentFolder ? parentFolder.depth + 1 : 0,
    };
  }
  return { targetParentId: null, targetDepth: 0 };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Convert browser-picked files into workspace sidebar media nodes ready for import. */
export async function buildSidebarUploadNodes(
  files: FileList,
  nodes: SidebarNode[],
  selectedNode: SidebarNode | null,
): Promise<SidebarNode[]> {
  const { targetParentId, targetDepth } = resolveUploadPlacement(nodes, selectedNode);
  const newNodes: SidebarNode[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const mediaType = inferMediaType(file);
    const dataUrl = await readFileAsDataUrl(file);

    newNodes.push({
      id: `media-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      name: file.name,
      content: `Uploaded ${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
      type: "media",
      parentId: targetParentId,
      depth: targetDepth,
      tags: [mediaType],
      mediaType,
      mimeType: file.type || (mediaType === "pdf" ? "application/pdf" : undefined),
      dataUrl,
    });
  }

  return newNodes;
}

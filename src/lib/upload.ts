import { supabase } from "@/integrations/supabase/client";
import type { Attachment } from "@/lib/assignments.functions";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 5;

const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx"];
const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export function formatBytes(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.includes(ext) || (file.type && !ALLOWED_TYPES.includes(file.type)))
    return `${file.name}: only PDF, DOC and DOCX files are accepted.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name}: files must be 20 MB or smaller.`;
  if (file.size === 0) return `${file.name}: file is empty.`;
  return null;
}

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "").slice(-100) || "file";
}

/** Verify the file's real content matches its extension (magic bytes). */
export async function verifyFileSignature(file: File): Promise<string | null> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const ok =
    (ext === "pdf" && hex.startsWith("25504446")) || // %PDF
    (ext === "docx" && hex.startsWith("504b0304")) || // ZIP container
    (ext === "doc" && hex.startsWith("d0cf11e0a1b11ae1")); // OLE2
  return ok ? null : `${file.name}: file content doesn't match its type.`;
}

export async function uploadSubmissionFiles(input: {
  userId: string;
  assignmentId: string;
  files: File[];
}): Promise<Attachment[]> {
  if (input.files.length > MAX_FILES) throw new Error(`You can attach up to ${MAX_FILES} files.`);
  const uploaded: Attachment[] = [];
  for (const file of input.files) {
    const error = validateFile(file) ?? (await verifyFileSignature(file));
    if (error) throw new Error(error);
    const path = `${input.userId}/${input.assignmentId}/${Date.now()}-${safeName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from("submissions")
      .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
    if (uploadError) throw new Error(`Could not upload ${file.name}: ${uploadError.message}`);
    uploaded.push({ name: file.name, url: "", path, size: file.size });
  }
  return uploaded;
}

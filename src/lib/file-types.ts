export type FileCategory = "file" | "doc" | "image" | "video" | "audio";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif"]);
const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "mov",
  "avi",
  "mkv",
  "flv",
  "wmv",
  "m4v",
  "webm",
  "ogv",
  "mpeg",
  "mpg",
  "3gp",
  "m2ts",
  "mts",
]);
const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "wma",
  "aac",
  "flac",
  "m4a",
  "opus",
]);
const DOC_EXTENSIONS = new Set([
  "txt",
  "md",
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "csv",
  "rtf",
  "odt",
  "ods",
  "odp",
  "json",
]);

/**
 * Classify an uploaded file into a high-level category using its MIME type
 * first, falling back to its sanitized extension. Intentionally treats raw
 * HTML/SVG as generic `"file"` rather than inline-renderable media.
 */
export function classifyFileType(
  mimeType?: string | null,
  fileName?: string | null,
): FileCategory {
  const normalizedMime = (mimeType ?? "").toLowerCase().trim();

  if (
    normalizedMime.startsWith("image/") &&
    normalizedMime !== "image/svg+xml"
  ) {
    return "image";
  }
  if (normalizedMime.startsWith("video/")) {
    return "video";
  }
  if (normalizedMime.startsWith("audio/")) {
    return "audio";
  }
  if (
    normalizedMime === "application/pdf" ||
    normalizedMime === "text/plain" ||
    normalizedMime === "text/markdown" ||
    normalizedMime === "text/csv" ||
    normalizedMime === "application/json" ||
    normalizedMime.includes("wordprocessingml") ||
    normalizedMime.includes("spreadsheetml") ||
    normalizedMime.includes("presentationml") ||
    normalizedMime === "application/msword"
  ) {
    return "doc";
  }

  const ext = fileName?.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  if (AUDIO_EXTENSIONS.has(ext)) return "audio";
  if (DOC_EXTENSIONS.has(ext)) return "doc";

  return "file";
}

const ALLOWED_STORAGE_HOST_SUFFIXES = [
  ".ufs.sh",
  ".utfs.io",
  ".uploadthing.com",
  ".r2.cloudflarestorage.com",
];

const ALLOWED_STORAGE_EXACT_HOSTS = new Set(["utfs.io", "uploadthing.com"]);

/**
 * Validate that a remote file URL uses HTTPS and points to a trusted storage
 * host before any server-side `fetch` (prevents SSRF).
 */
export function isAllowedStorageUrl(
  rawUrl: string,
  extraAllowedHost?: string,
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (extraAllowedHost && host === extraAllowedHost.toLowerCase()) {
    return true;
  }

  if (ALLOWED_STORAGE_EXACT_HOSTS.has(host)) {
    return true;
  }

  return ALLOWED_STORAGE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

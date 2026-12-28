/**
 * Pure formatting helpers shared across Drive views and previewers.
 */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** index;
  const formatted =
    index === 0
      ? Math.round(value).toString()
      : value.toFixed(value >= 10 ? 1 : 2);
  return `${formatted} ${units[index]}`;
}

export function formatRelativeTime(timestampMs: number): string {
  const diffSeconds = Math.floor((Date.now() - timestampMs) / 1000);
  if (diffSeconds < 60) return "Just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year:
      new Date(timestampMs).getFullYear() === new Date().getFullYear()
        ? undefined
        : "numeric",
  }).format(new Date(timestampMs));
}

export function getFileExtension(name: string): string {
  const parts = name.split(".");
  if (parts.length < 2) return "";
  return parts[parts.length - 1]?.toLowerCase() ?? "";
}

export function isMarkdownOrTextFile(
  name: string,
  mimeType?: string,
  hasInlineContent?: boolean,
): boolean {
  if (hasInlineContent) return true;
  const ext = getFileExtension(name);
  if (
    [
      "md",
      "markdown",
      "txt",
      "json",
      "csv",
      "ts",
      "tsx",
      "js",
      "jsx",
      "css",
      "yml",
      "yaml",
      "xml",
      "log",
    ].includes(ext)
  ) {
    return true;
  }
  const mime = (mimeType ?? "").toLowerCase();
  return (
    mime === "text/plain" ||
    mime === "text/markdown" ||
    mime === "text/csv" ||
    mime === "application/json"
  );
}

import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatRelativeTime,
  getFileExtension,
  isMarkdownOrTextFile,
} from "./format";

describe("formatBytes", () => {
  it("formats zero, bytes, KB, MB, and GB cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(-5)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.50 KB");
    expect(formatBytes(15 * 1024 * 1024)).toBe("15.0 MB");
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
  });
});

describe("formatRelativeTime", () => {
  it("formats recent timestamps into concise human labels", () => {
    const now = Date.now();
    expect(formatRelativeTime(now - 10_000)).toBe("Just now");
    expect(formatRelativeTime(now - 5 * 60_000)).toBe("5m ago");
    expect(formatRelativeTime(now - 3 * 3_600_000)).toBe("3h ago");
    expect(formatRelativeTime(now - 26 * 3_600_000)).toBe("Yesterday");
  });
});

describe("file extension & text helpers", () => {
  it("extracts lowercase extensions and detects editable text/markdown", () => {
    expect(getFileExtension("notes.MD")).toBe("md");
    expect(getFileExtension("README")).toBe("");
    expect(isMarkdownOrTextFile("notes.md")).toBe(true);
    expect(isMarkdownOrTextFile("photo.png", "image/png", false)).toBe(false);
    expect(
      isMarkdownOrTextFile("untitled", "application/octet-stream", true),
    ).toBe(true);
  });
});

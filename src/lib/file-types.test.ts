import { describe, expect, it } from "vitest";
import { classifyFileType, isAllowedStorageUrl } from "./file-types";

describe("classifyFileType", () => {
  it("classifies standard MIME types accurately", () => {
    expect(classifyFileType("image/png", "photo.png")).toBe("image");
    expect(classifyFileType("video/mp4", "clip.mp4")).toBe("video");
    expect(classifyFileType("audio/mpeg", "song.mp3")).toBe("audio");
    expect(classifyFileType("application/pdf", "report.pdf")).toBe("doc");
    expect(classifyFileType("text/markdown", "notes.md")).toBe("doc");
  });

  it("treats SVG and HTML as generic files rather than inline media/docs", () => {
    expect(classifyFileType("image/svg+xml", "vector.svg")).toBe("file");
    expect(classifyFileType("text/html", "index.html")).toBe("file");
    expect(classifyFileType(null, "diagram.svg")).toBe("file");
    expect(classifyFileType(null, "page.html")).toBe("file");
  });

  it("falls back to extension when MIME type is missing or octet-stream", () => {
    expect(classifyFileType("application/octet-stream", "archive.PDF")).toBe(
      "doc",
    );
    expect(classifyFileType(undefined, "clip.webm")).toBe("video");
    expect(classifyFileType(undefined, "voice.m4a")).toBe("audio");
    expect(classifyFileType(undefined, "binary.bin")).toBe("file");
  });
});

describe("isAllowedStorageUrl", () => {
  it("allows HTTPS URLs on trusted storage hosts", () => {
    expect(isAllowedStorageUrl("https://utfs.io/f/abc123")).toBe(true);
    expect(isAllowedStorageUrl("https://abc.ufs.sh/f/xyz")).toBe(true);
    expect(
      isAllowedStorageUrl(
        "https://acct.r2.cloudflarestorage.com/pilot/file.png",
      ),
    ).toBe(true);
    expect(
      isAllowedStorageUrl("https://files.example.com/key", "files.example.com"),
    ).toBe(true);
  });

  it("rejects non-HTTPS, localhost, metadata IPs, and untrusted hosts", () => {
    expect(isAllowedStorageUrl("http://utfs.io/f/abc123")).toBe(false);
    expect(isAllowedStorageUrl("http://169.254.169.254/latest/meta-data")).toBe(
      false,
    );
    expect(isAllowedStorageUrl("https://127.0.0.1/secret")).toBe(false);
    expect(isAllowedStorageUrl("https://evil-utfs.io/f/abc")).toBe(false);
    expect(isAllowedStorageUrl("not-a-url")).toBe(false);
  });
});

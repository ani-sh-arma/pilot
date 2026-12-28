// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const TEST_SECRET = "test-server-secret-0123456789abcdef";

const modules = {
  "./_generated/api.ts": () => import("./_generated/api"),
  "./_generated/server.ts": () => import("./_generated/server"),
  "./files.ts": () => import("./files"),
  "./folders.ts": () => import("./folders"),
  "./shares.ts": () => import("./shares"),
};

function createTestConvex() {
  return convexTest(schema, modules);
}

describe("Pilot Convex drive backend", () => {
  beforeEach(() => {
    process.env.CONVEX_SERVER_SECRET = TEST_SECRET;
    vi.useRealTimers();
  });

  it("rejects unauthenticated calls with Unauthorized", async () => {
    const t = createTestConvex();

    await expect(t.query(api.folders.getRootFolder, {})).rejects.toThrow(
      "Unauthorized",
    );
    await expect(t.mutation(api.folders.ensureHomeVault, {})).rejects.toThrow(
      "Unauthorized",
    );
    await expect(t.query(api.files.getRecentFiles, {})).rejects.toThrow(
      "Unauthorized",
    );
    await expect(t.query(api.files.getStorageUsage, {})).rejects.toThrow(
      "Unauthorized",
    );
    await expect(t.query(api.shares.listMyShares, {})).rejects.toThrow(
      "Unauthorized",
    );
  });

  it("ensureHomeVault is idempotent and tenant-isolated", async () => {
    const t = createTestConvex();
    const userA = t.withIdentity({ subject: "user_a" });
    const userB = t.withIdentity({ subject: "user_b" });

    const rootA1 = await userA.mutation(api.folders.ensureHomeVault, {});
    const rootA2 = await userA.mutation(api.folders.ensureHomeVault, {});
    expect(rootA2).toBe(rootA1);

    const contentsA = await userA.query(api.folders.getFolderContents, {
      folderId: rootA1,
    });
    expect(contentsA).not.toBeNull();
    expect(contentsA?.folders.map((f) => f.name)).toEqual([
      "Documents",
      "Pictures",
    ]);

    const docId = await userA.mutation(api.files.createTextDocument, {
      name: "secret.md",
      parentId: rootA1,
      content: "private notes",
    });

    // User B gets their own isolated vault
    const rootB = await userB.mutation(api.folders.ensureHomeVault, {});
    expect(rootB).not.toBe(rootA1);

    // User B cannot read, rename, move, trash, or delete User A's folder/file
    expect(
      await userB.query(api.folders.getFolder, { folderId: rootA1 }),
    ).toBeNull();
    expect(
      await userB.query(api.folders.getFolderContents, { folderId: rootA1 }),
    ).toBeNull();
    expect(await userB.query(api.files.getFile, { fileId: docId })).toBeNull();

    await expect(
      userB.mutation(api.folders.renameFolder, {
        folderId: rootA1,
        name: "Hacked",
      }),
    ).rejects.toThrow("Folder not found");
    await expect(
      userB.mutation(api.folders.moveFolder, {
        folderId: contentsA!.folders[0]!._id,
        newParentId: rootB,
      }),
    ).rejects.toThrow("Folder not found");
    await expect(
      userB.mutation(api.folders.trashFolder, {
        folderId: contentsA!.folders[0]!._id,
      }),
    ).rejects.toThrow("Folder not found");
    await expect(
      userB.mutation(api.folders.permanentlyDeleteFolder, {
        folderId: contentsA!.folders[0]!._id,
      }),
    ).rejects.toThrow("Folder not found");
    await expect(
      userB.mutation(api.files.renameFile, { fileId: docId, name: "hack.md" }),
    ).rejects.toThrow("File not found");
    await expect(
      userB.mutation(api.files.permanentlyDeleteFile, { fileId: docId }),
    ).rejects.toThrow("File not found");
  });

  it("moveFolder rejects root, self-move, descendant cycles, and trashed targets", async () => {
    const t = createTestConvex();
    const user = t.withIdentity({ subject: "user_a" });

    const rootId = await user.mutation(api.folders.ensureHomeVault, {});
    const parentId = await user.mutation(api.folders.createFolder, {
      name: "Parent",
      parentId: rootId,
    });
    const childId = await user.mutation(api.folders.createFolder, {
      name: "Child",
      parentId: parentId,
    });
    const grandChildId = await user.mutation(api.folders.createFolder, {
      name: "GrandChild",
      parentId: childId,
    });
    const siblingId = await user.mutation(api.folders.createFolder, {
      name: "Sibling",
      parentId: rootId,
    });

    await expect(
      user.mutation(api.folders.moveFolder, {
        folderId: rootId,
        newParentId: siblingId,
      }),
    ).rejects.toThrow("Cannot move root folder");

    await expect(
      user.mutation(api.folders.moveFolder, {
        folderId: parentId,
        newParentId: parentId,
      }),
    ).rejects.toThrow("Cannot move a folder into itself");

    await expect(
      user.mutation(api.folders.moveFolder, {
        folderId: parentId,
        newParentId: grandChildId,
      }),
    ).rejects.toThrow("Cannot move a folder into its own descendant");

    await user.mutation(api.folders.trashFolder, { folderId: siblingId });
    await expect(
      user.mutation(api.folders.moveFolder, {
        folderId: grandChildId,
        newParentId: siblingId,
      }),
    ).rejects.toThrow("Cannot move into a trashed folder");

    // Valid move succeeds and updates breadcrumbs
    await user.mutation(api.folders.moveFolder, {
      folderId: grandChildId,
      newParentId: rootId,
    });
    const moved = await user.query(api.folders.getFolderContents, {
      folderId: grandChildId,
    });
    expect(moved?.parents.map((p) => p.name)).toEqual(["Home", "GrandChild"]);
  });

  it("supports trashFolder, restoreFolder, and permanentlyDeleteFolder with storage keys", async () => {
    const t = createTestConvex();
    const user = t.withIdentity({ subject: "user_a" });

    const rootId = await user.mutation(api.folders.ensureHomeVault, {});
    const projectId = await user.mutation(api.folders.createFolder, {
      name: "Project",
      parentId: rootId,
    });
    const nestedId = await user.mutation(api.folders.createFolder, {
      name: "Assets",
      parentId: projectId,
    });

    const uploadedId = await t.mutation(api.files.createFileFromUpload, {
      serverSecret: TEST_SECRET,
      ownerId: "user_a",
      name: "banner.png",
      mimeType: "image/png",
      category: "image",
      parentId: nestedId,
      url: "https://utfs.io/f/banner-key",
      storageKey: "banner-key",
      sizeBytes: 2048,
    });
    const inlineId = await user.mutation(api.files.createTextDocument, {
      name: "readme.md",
      parentId: projectId,
      content: "# Project",
    });

    // Rejects trashing or deleting root folder
    await expect(
      user.mutation(api.folders.trashFolder, { folderId: rootId }),
    ).rejects.toThrow("Cannot trash root folder");
    await expect(
      user.mutation(api.folders.permanentlyDeleteFolder, { folderId: rootId }),
    ).rejects.toThrow("Cannot delete root folder");

    // Trash folder marks entire subtree trashed and Trash shows top-level entry
    await user.mutation(api.folders.trashFolder, { folderId: projectId });
    const trashed = await user.query(api.files.getTrashedItems, {});
    expect(trashed.folders.map((f) => f._id)).toEqual([projectId]);
    expect(trashed.files).toEqual([]);
    expect(trashed.totalFolderCount).toBe(2);
    expect(trashed.totalFileCount).toBe(2);

    expect(
      await user.query(api.folders.getFolderContents, { folderId: projectId }),
    ).toBeNull();

    // Restore folder restores subtree
    await user.mutation(api.folders.restoreFolder, { folderId: projectId });
    const restored = await user.query(api.folders.getFolderContents, {
      folderId: nestedId,
    });
    expect(restored?.files.map((f) => f._id)).toEqual([uploadedId]);
    expect(
      await user.query(api.files.getFile, { fileId: inlineId }),
    ).toMatchObject({ isTrashed: false });

    // Restore file whose parent is trashed re-parents to root
    await user.mutation(api.folders.trashFolder, { folderId: projectId });
    await user.mutation(api.files.restoreFile, { fileId: inlineId });
    const restoredInline = await user.query(api.files.getFile, {
      fileId: inlineId,
    });
    expect(restoredInline?.isTrashed).toBe(false);
    expect(restoredInline?.parentId).toBe(rootId);

    // Permanently delete returns only non-empty storage keys and deletes share links
    await user.mutation(api.folders.restoreFolder, { folderId: projectId });
    await user.mutation(api.shares.createShareLink, {
      resourceType: "folder",
      folderId: projectId,
      permission: "view",
    });
    const shareBefore = await user.mutation(api.shares.createShareLink, {
      resourceType: "file",
      fileId: uploadedId,
      permission: "download",
    });

    const result = await user.mutation(api.folders.permanentlyDeleteFolder, {
      folderId: projectId,
    });
    expect(result.deletedStorageKeys).toEqual(["banner-key"]);
    expect(
      await user.query(api.folders.getFolder, { folderId: projectId }),
    ).toBeNull();
    expect(
      await user.query(api.files.getFile, { fileId: uploadedId }),
    ).toBeNull();
    expect(
      await t.query(api.shares.resolveShareToken, { token: shareBefore.token }),
    ).toEqual({ status: "not_found" });
  });

  it("creates and updates inline text documents with accurate UTF-8 byte sizes", async () => {
    const t = createTestConvex();
    const user = t.withIdentity({ subject: "user_a" });

    const rootId = await user.mutation(api.folders.ensureHomeVault, {});
    const docId = await user.mutation(api.files.createTextDocument, {
      name: "notes.md",
      parentId: rootId,
      content: "Hello",
    });

    const created = await user.query(api.files.getFile, { fileId: docId });
    expect(created?.storageKey).toBe("");
    expect(created?.url).toBe("");
    expect(created?.mimeType).toBe("text/markdown");
    expect(created?.category).toBe("doc");
    expect(created?.sizeBytes).toBe(5);
    expect(created?.content).toBe("Hello");

    const updatedContent = "Hello 🌍"; // 6 ASCII bytes + 4 UTF-8 emoji bytes = 10
    await user.mutation(api.files.updateTextDocument, {
      fileId: docId,
      name: "updated-notes.md",
      content: updatedContent,
    });

    const updated = await user.query(api.files.getFile, { fileId: docId });
    expect(updated?.name).toBe("updated-notes.md");
    expect(updated?.content).toBe(updatedContent);
    expect(updated?.sizeBytes).toBe(
      new TextEncoder().encode(updatedContent).byteLength,
    );

    const usage = await user.query(api.files.getStorageUsage, {});
    expect(usage.usedBytes).toBe(updated?.sizeBytes);
    expect(usage.fileCount).toBe(1);
    expect(usage.byCategory.doc).toBe(updated?.sizeBytes);
  });

  it("handles share link creation, public resolution without leaks, expiry, and revocation", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const t = createTestConvex();
    const user = t.withIdentity({ subject: "user_a" });
    const otherUser = t.withIdentity({ subject: "user_b" });

    const rootId = await user.mutation(api.folders.ensureHomeVault, {});
    const folderId = await user.mutation(api.folders.createFolder, {
      name: "Shared Folder",
      parentId: rootId,
    });
    const fileId = await t.mutation(api.files.createFileFromUpload, {
      serverSecret: TEST_SECRET,
      ownerId: "user_a",
      name: "report.pdf",
      mimeType: "application/pdf",
      category: "doc",
      parentId: folderId,
      url: "https://utfs.io/f/secret-report",
      storageKey: "secret-storage-key",
      sizeBytes: 4096,
    });

    // Tenant cannot share another user's file
    await expect(
      otherUser.mutation(api.shares.createShareLink, {
        resourceType: "file",
        fileId,
        permission: "view",
      }),
    ).rejects.toThrow("File not found");

    const fileShare = await user.mutation(api.shares.createShareLink, {
      resourceType: "file",
      fileId,
      permission: "view",
      expiresInHours: 1,
    });
    const folderShare = await user.mutation(api.shares.createShareLink, {
      resourceType: "folder",
      folderId,
      permission: "download",
    });

    // Public unauthenticated resolution works and never exposes ownerId/storageKey
    const resolvedFile = await t.query(api.shares.resolveShareToken, {
      token: fileShare.token,
    });
    expect(resolvedFile.status).toBe("ok");
    if (resolvedFile.status === "ok") {
      expect(resolvedFile.permission).toBe("view");
      expect(resolvedFile.resourceType).toBe("file");
      expect(resolvedFile.file?._id).toBe(fileId);
      expect(resolvedFile.file).not.toHaveProperty("ownerId");
      expect(resolvedFile.file).not.toHaveProperty("storageKey");
      expect(resolvedFile).not.toHaveProperty("ownerId");
    }

    const resolvedFolder = await t.query(api.shares.resolveShareToken, {
      token: folderShare.token,
    });
    expect(resolvedFolder.status).toBe("ok");
    if (resolvedFolder.status === "ok") {
      expect(resolvedFolder.folder?._id).toBe(folderId);
      expect(resolvedFolder.folderFiles).toHaveLength(1);
      expect(resolvedFolder.folderFiles?.[0]).not.toHaveProperty("ownerId");
      expect(resolvedFolder.folderFiles?.[0]).not.toHaveProperty("storageKey");
    }

    const myShares = await user.query(api.shares.listMyShares, {});
    expect(myShares).toHaveLength(2);

    // Expiry check
    vi.setSystemTime(new Date("2026-01-01T02:00:00.000Z"));
    expect(
      await t.query(api.shares.resolveShareToken, { token: fileShare.token }),
    ).toEqual({ status: "expired" });

    // Revocation check
    await user.mutation(api.shares.revokeShareLink, {
      shareId: folderShare._id,
    });
    expect(
      await t.query(api.shares.resolveShareToken, { token: folderShare.token }),
    ).toEqual({ status: "revoked" });

    expect(
      await user.query(api.shares.listSharesForResource, { folderId }),
    ).toEqual([]);
  });

  it("enforces server secret on upload/webhook calls and purges expired trash", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const t = createTestConvex();
    const user = t.withIdentity({ subject: "user_a" });
    const rootId = await user.mutation(api.folders.ensureHomeVault, {});

    await expect(
      t.mutation(api.files.createFileFromUpload, {
        serverSecret: "wrong-secret-0123456789",
        ownerId: "user_a",
        name: "bad.txt",
        mimeType: "text/plain",
        category: "doc",
        parentId: rootId,
        url: "https://utfs.io/f/bad",
        storageKey: "bad",
        sizeBytes: 10,
      }),
    ).rejects.toThrow("Unauthorized");

    const fileId = await t.mutation(api.files.createFileFromUpload, {
      serverSecret: TEST_SECRET,
      ownerId: "user_a",
      name: "old.txt",
      mimeType: "text/plain",
      category: "doc",
      parentId: rootId,
      url: "https://utfs.io/f/old-key",
      storageKey: "old-key",
      sizeBytes: 12,
    });

    await user.mutation(api.files.trashFile, { fileId });

    // Not yet expired after 10 days
    vi.setSystemTime(new Date("2026-01-11T00:00:00.000Z"));
    const earlyPurge = await t.mutation(internal.files.purgeExpiredTrash, {});
    expect(earlyPurge.deletedFileCount).toBe(0);

    // Expired after 31 days
    vi.setSystemTime(new Date("2026-02-02T00:00:00.000Z"));
    const purgeResult = await t.mutation(internal.files.purgeExpiredTrash, {});
    expect(purgeResult.deletedFileCount).toBe(1);
    expect(purgeResult.deletedStorageKeys).toEqual(["old-key"]);
    expect(await user.query(api.files.getFile, { fileId })).toBeNull();
  });
});

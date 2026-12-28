import type { WebhookEvent } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { UTApi } from "uploadthing/server";
import { env } from "~/env";
import { Mutations, Queries } from "~/server/db/queries";

const utApi = new UTApi();

export async function POST(req: Request) {
  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing svix headers" },
      { status: 400 },
    );
  }

  // Verify against the exact raw request body bytes so HMAC signatures match.
  const body = await req.text();

  const webhookSecret = env.CLERK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 },
    );
  }

  const wh = new Webhook(webhookSecret);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(body, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as WebhookEvent;
  } catch (err) {
    console.error("Error verifying Clerk webhook:", err);
    return NextResponse.json(
      { error: "Error verifying webhook" },
      { status: 400 },
    );
  }

  if (evt.type === "user.deleted") {
    const { id: userId } = evt.data;

    try {
      if (!userId) {
        return NextResponse.json(
          { error: "User ID not available" },
          { status: 400 },
        );
      }

      const ownersFiles = await Queries.getFilesByOwnerForWebhook(userId);
      const keys = ownersFiles
        .map((file) => file.fileKey)
        .filter((key): key is string => Boolean(key));

      if (keys.length > 0) {
        await utApi.deleteFiles(keys);
      }

      await Mutations.deleteFilesByOwnerForWebhook(userId);
      await Mutations.deleteFoldersByOwnerForWebhook(userId);

      return NextResponse.json({ success: true }, { status: 200 });
    } catch (error) {
      console.error("Error deleting user data:", error);
      return NextResponse.json(
        { error: "Error deleting user data" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ success: true }, { status: 200 });
}

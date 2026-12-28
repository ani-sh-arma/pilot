import type { Metadata } from "next";
import { ShareViewer } from "./share-viewer";

export const metadata: Metadata = {
  title: "Shared item — Pilot",
  description: "View a file or folder shared via Pilot.",
};

export default async function SharePage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  return <ShareViewer token={token} />;
}

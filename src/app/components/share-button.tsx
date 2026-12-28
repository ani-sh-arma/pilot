import { Share } from "lucide-react";
import React from "react";
import toast from "react-hot-toast";
import { getErrorMessage } from "~/lib/utils/error-handling";

interface ShareButtonProps {
  title: string;
  text: string;
  url: string;
}

const ShareButton: React.FC<ShareButtonProps> = ({ title, text, url }) => {
  const handleShare = async () => {
    if (!url) {
      toast.error("No shareable URL available");
      return;
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        toast.error(`Sharing failed: ${getErrorMessage(error)}`);
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch (error) {
      toast.error(`Failed to copy link: ${getErrorMessage(error)}`);
    }
  };

  return (
    <button
      type="button"
      className="flex w-full items-center px-4 py-2 text-sm text-gray-200 hover:bg-gray-600"
      onClick={() => void handleShare()}
    >
      <Share className="mr-2 h-4 w-4" />
      Share
    </button>
  );
};

export default ShareButton;

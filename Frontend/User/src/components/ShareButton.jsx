import { useState } from "react";
import { Button } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";

/** Share the page (the phone's share sheet), or copy its link where there is none. */
const ShareButton = ({ url, title, text, onShare, className }) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = url || window.location.href;

    if (onShare) {
      onShare();
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: title || document.title, text: text || "", url: shareUrl });
      } catch {
        // The visitor closed the share sheet.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard access: nothing to do.
    }
  };

  return (
    <Button variant="outline" onClick={handleShare} className={className}>
      <Icon name={copied ? "check" : "share"} />
      {copied ? "Copied!" : "Share"}
    </Button>
  );
};

export default ShareButton;

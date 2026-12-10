import { useState } from "react";
import { Button } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";
import { shareLink } from "../utils/share";

/** Share the page (the phone's share sheet), or copy its link where there is none. */
const ShareButton = ({ url, title, text, onShare, className }) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    if (onShare) {
      onShare();
      return;
    }
    const how = await shareLink({ url, title, text });
    if (how === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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

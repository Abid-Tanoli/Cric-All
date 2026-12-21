import React from "react";
import IssueReportButton from "./IssueReportButton";

export default function RequestDeletionButton({
  orgId,
  label = "Request deletion",
  targetType,
  targetId,
  subject,
  // Kit outline Button in the danger colour (IssueReportButton renders it).
  className = "text-destructive hover:text-destructive",
  onCreated,
}) {
  return (
    <IssueReportButton
      orgId={orgId}
      type="deletion_request"
      targetType={targetType}
      targetId={targetId}
      label={label}
      initialSubject={subject || `Deletion request: ${label.replace(/^Request\s+/i, "")}`}
      className={className}
      size="sm"
      onCreated={onCreated}
    />
  );
}

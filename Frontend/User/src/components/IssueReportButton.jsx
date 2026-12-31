import React, { useEffect, useState } from "react";
import { createOrganizationIssue } from "../services/organizationApi";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from "@shared/ui/shadcn";

export default function IssueReportButton({
  orgId,
  type = "issue",
  targetType,
  targetId,
  label = "Report an issue",
  initialSubject = "",
  className = "",
  size = "default",
  onCreated,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : innerOpen;
  const setOpen = (nextOpen) => {
    if (!controlled) setInnerOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const openForm = () => {
    setSubject(initialSubject);
    setDescription("");
    setError("");
    setSubmitted(false);
    setBusy(false);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    setSubject(initialSubject);
    setDescription("");
    setError("");
    setSubmitted(false);
    setBusy(false);
  }, [open, initialSubject]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createOrganizationIssue(orgId, {
        type,
        subject: subject.trim(),
        description: description.trim(),
        ...(targetType ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
      });
      setSubmitted(true);
      window.dispatchEvent(new Event("bq-organization-issues-changed"));
      onCreated?.();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not send this report.");
    } finally {
      setBusy(false);
    }
  };

  const subjectId = `issue-subject-${type}-${targetId || "org"}`;
  const descriptionId = `issue-description-${type}-${targetId || "org"}`;

  return (
    <>
      {hideTrigger ? null : (
        <Button variant="outline" size={size} onClick={openForm} className={className}>
          {label}
        </Button>
      )}
      {/* Kit Dialog: bottom sheet on phones, centred from 640px; Escape, a tap
          outside and the phone Back button close it. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showClose={false} aria-labelledby="issue-report-title" className="z-[12001]">
          <div className="flex items-start justify-between gap-3">
            <DialogHeader className="pr-0">
              <DialogTitle id="issue-report-title">
                {type === "deletion_request" ? "Request deletion" : "Report an issue"}
              </DialogTitle>
              <DialogDescription className="text-sm">
                Your report is visible to the platform administrators.
              </DialogDescription>
            </DialogHeader>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setOpen(false)}
              className="shrink-0 text-muted-foreground"
              aria-label="Close report form"
            >
              ×
            </Button>
          </div>

          {submitted ? (
            <div className="space-y-4">
              <p role="status" className="rounded-ui border border-success/30 bg-success/10 p-4 text-sm font-semibold text-success">
                Report submitted. You can follow its status from My reports.
              </p>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {error ? (
                <p role="alert" className="rounded-ui border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor={subjectId}>Subject *</Label>
                <Input
                  id={subjectId}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  required
                  maxLength={150}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={descriptionId}>{type === "deletion_request" ? "Reason *" : "Description *"}</Label>
                <Textarea
                  id={descriptionId}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                  maxLength={5000}
                  rows={5}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy || !subject.trim() || !description.trim()}>
                  {busy ? "Sending…" : "Submit report"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

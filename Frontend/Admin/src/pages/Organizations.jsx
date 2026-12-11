import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import ConfirmModal from "../components/ConfirmModal";
import {
  ORG_TYPES,
  emptyTypeDetails,
  fieldsForOrgType,
  normalizeOrgType,
  orgTypeLabel,
  serializeTypeDetails,
  verificationBadge,
} from "../../../Shared/orgTypes.js";

const errMsg = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-link/30 focus:border-link";
const labelCls = "block text-sm font-bold capitalize text-muted-foreground mb-2";
const btnCls =
  "rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90";

export default function Organizations() {
  const [orgs, setOrgs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [orgTypeFilter, setOrgTypeFilter] = useState("all");
  const [verificationFilter, setVerificationFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 50;

  const [editing, setEditing] = useState(null); // org object being edited
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null); // org pending delete
  const [reviewing, setReviewing] = useState(null); // { org, decision }
  const [reviewNote, setReviewNote] = useState("");

  // Handover: find-or-create the owner's account, assign ownership, and show
  // the temporary password exactly once so the admin can pass it on.
  const [handover, setHandover] = useState(null);
  const [handoverForm, setHandoverForm] = useState(null);
  const [handoverResult, setHandoverResult] = useState(null);
  const [handingOver, setHandingOver] = useState(false);
  const [confirmingHandover, setConfirmingHandover] = useState(false);

  const load = async () => {
    setLoading(true);
    setErr(null);
    try {
      const [orgRes, catRes] = await Promise.all([
        api.get("/organizations", {
          params: {
            page,
            limit: PAGE_SIZE,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(orgTypeFilter !== "all" ? { orgType: orgTypeFilter } : {}),
            ...(verificationFilter !== "all" ? { verificationStatus: verificationFilter } : {}),
          },
        }),
        api.get("/team-categories").catch(() => ({ data: [] })),
      ]);
      // The endpoint is paginated: { items, total, page, limit, pages }.
      const payload = orgRes.data || {};
      setOrgs(Array.isArray(payload) ? payload : payload.items || []);
      if (!Array.isArray(payload)) setTotal(payload.total || 0);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
    } catch (error) {
      setErr(errMsg(error, "Failed to load organizations"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, orgTypeFilter, verificationFilter]);

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  const openEdit = (org) => {
    setEditing(org);
    setForm({
      name: org.name || "",
      shortName: org.shortName || "",
      description: org.description || "",
      website: org.website || "",
      category: org.category?._id || "",
      orgType: normalizeOrgType(org),
      typeDetails: { ...emptyTypeDetails(normalizeOrgType(org)), ...(org.typeDetails || {}) },
      isActive: org.isActive !== false,
    });
    setErr(null);
    setNotice("");
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await api.put(`/organizations/${editing._id}`, {
        name: form.name.trim(),
        shortName: form.shortName.trim(),
        description: form.description.trim(),
        website: form.website.trim(),
        category: form.category || undefined,
        orgType: form.orgType,
        typeDetails: serializeTypeDetails(form.orgType, form.typeDetails),
        isActive: form.isActive,
      });
      setNotice(`"${form.name}" updated.`);
      setEditing(null);
      setForm(null);
      await load();
    } catch (error) {
      setErr(errMsg(error, "Could not update the organization"));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (org) => {
    setErr(null);
    try {
      await api.put(`/organizations/${org._id}`, { isActive: org.isActive === false });
      setNotice(`"${org.name}" ${org.isActive === false ? "activated" : "deactivated"}.`);
      await load();
    } catch (error) {
      setErr(errMsg(error, "Could not change status"));
    }
  };

  const openReview = (org, decision) => {
    setReviewing({ org, decision });
    setReviewNote("");
    setErr(null);
  };

  const submitReview = async () => {
    const { org, decision } = reviewing;
    setSaving(true);
    setErr(null);
    try {
      await api.post(`/organizations/${org._id}/verification/${decision}`, { note: reviewNote.trim() });
      setNotice(`"${org.name}" ${decision === "approve" ? "verified" : "rejected"}.`);
      setReviewing(null);
      await load();
    } catch (error) {
      setErr(errMsg(error, "Could not record the verification decision"));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setErr(null);
    try {
      await api.delete(`/organizations/${deleting._id}`);
      setNotice(`"${deleting.name}" deleted.`);
      setDeleting(null);
      await load();
    } catch (error) {
      setErr(errMsg(error, "Could not delete the organization"));
      setDeleting(null);
    }
  };

  const openHandover = (org) => {
    setHandover(org);
    setHandoverForm({
      // The person receiving the organization is usually not the current owner,
      // so never pre-fill the name with the old owner's: an admin who only
      // changes the email/phone would otherwise create the new account under
      // the wrong name.
      name: "",
      email: "",
      phone: "",
      resetExistingPassword: false,
    });
    setHandoverResult(null);
    setConfirmingHandover(false);
    setErr(null);
    setNotice("");
  };

  const closeHandover = () => {
    setHandover(null);
    setHandoverForm(null);
    setHandoverResult(null);
    setConfirmingHandover(false);
  };

  const reviewHandover = (e) => {
    e.preventDefault();
    if (!handover || !handoverForm) return;
    setErr(null);
    setConfirmingHandover(true);
  };

  const submitHandover = async () => {
    if (!handover || !handoverForm) return;
    setConfirmingHandover(false);
    setHandingOver(true);
    setErr(null);
    try {
      const { data } = await api.post(`/admin/organizations/${handover._id}/handover`, {
        name: handoverForm.name.trim(),
        email: handoverForm.email.trim() || undefined,
        phone: handoverForm.phone.trim() || undefined,
        resetExistingPassword: handoverForm.resetExistingPassword,
      });
      setHandoverResult(data);
      setNotice(`"${handover.name}" handed over to ${data.owner.name}.`);
      await load();
    } catch (error) {
      setErr(errMsg(error, "Could not hand over the organization"));
    } finally {
      setHandingOver(false);
    }
  };

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${label} copied.`);
    } catch {
      setErr("Could not copy. Please select and copy the value manually.");
    }
  };

  // Searching happens server side so it covers every page, not just this one.
  const filtered = orgs;
  // These two describe the current page, so they are labelled as such below.
  const ownerless = orgs.filter((o) => !o.owner).length;
  const inactive = orgs.filter((o) => o.isActive === false).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Organizations</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supervisory view — organizations self-manage from the user site; you can override anything here.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search organizations..."
            aria-label="Search organizations"
            className={`${inputCls} max-w-xs`}
          />
          <select
            value={orgTypeFilter}
            onChange={(e) => {
              setOrgTypeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by organization type"
            className={`${inputCls} max-w-[180px]`}
          >
            <option value="all">All types</option>
            {ORG_TYPES.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
          <select
            value={verificationFilter}
            onChange={(e) => {
              setVerificationFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by verification status"
            className={`${inputCls} max-w-[180px]`}
          >
            <option value="all">All verification</option>
            {["pending", "verified", "rejected", "unverified"].map((status) => (
              <option key={status} value={status}>{verificationBadge(status).label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total", value: total },
          { label: "Pending review on this page", value: orgs.filter((o) => o.verificationStatus === "pending").length },
          { label: "Ownerless on this page", value: ownerless },
          { label: "Inactive on this page", value: inactive },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm font-bold capitalize text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      {err && <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">{err}</div>}
      {notice && <div className="rounded-xl border border-success/40 bg-success/5 px-4 py-3 text-sm font-bold text-success">{notice}</div>}

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border text-sm font-bold capitalize text-muted-foreground">
              <th className="text-left px-4 py-3">Organization</th>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-left px-4 py-3">Type</th>
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-right px-4 py-3">Teams</th>
              <th className="text-right px-4 py-3">Players</th>
              <th className="text-right px-4 py-3">Members</th>
              <th className="text-center px-4 py-3">Status</th>
              <th className="text-center px-4 py-3">Verification</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="px-4 py-6 text-center text-muted-foreground font-semibold">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={10} className="px-4 py-6 text-center text-muted-foreground font-semibold">No organizations found.</td></tr>
            ) : (
              filtered.map((org) => (
                <tr key={org._id} className="border-b border-border/60 last:border-0 hover:bg-background/50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-foreground">{org.name}</p>
                    {org.shortName && <p className="text-sm font-bold capitalize text-muted-foreground">{org.shortName}</p>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground font-semibold">{org.category?.name || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground font-semibold">{orgTypeLabel(org)}</td>
                  <td className="px-4 py-3">
                    {org.owner ? (
                      <span className="font-semibold text-foreground">{org.owner.name}</span>
                    ) : (
                      <span className="text-sm font-bold text-warning">Platform-managed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-muted-foreground">{org.branchCount ?? 0}</td>
                  <td className="px-4 py-3 text-right font-semibold text-muted-foreground">{org.totalPlayers ?? 0}</td>
                  <td className="px-4 py-3 text-right font-semibold text-muted-foreground">{org.memberCount ?? 0}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`rounded-full border px-3 py-1 text-sm font-bold capitalize ${
                        org.isActive === false
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "border-success/40 bg-success/5 text-success"
                      }`}
                    >
                      {org.isActive === false ? "Inactive" : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full border px-3 py-1 text-sm font-bold capitalize ${verificationBadge(org.verificationStatus).className}`}>
                      {verificationBadge(org.verificationStatus).label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      {org.verificationStatus === "pending" ? (
                        <>
                          <button
                            onClick={() => openReview(org, "approve")}
                            className="rounded-lg border border-success/40 px-3 py-1.5 text-sm font-bold capitalize text-success hover:bg-success/5"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => openReview(org, "reject")}
                            className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm font-bold capitalize text-destructive hover:bg-destructive/10"
                          >
                            Reject
                          </button>
                        </>
                      ) : null}
                      {["verified", "rejected"].includes(org.verificationStatus) ? (
                        <button
                          onClick={() => openReview(org, "reset")}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                        >
                          Reset
                        </button>
                      ) : null}
                      <button
                        onClick={() => openHandover(org)}
                        className="rounded-lg border border-link px-3 py-1.5 text-sm font-bold capitalize text-link hover:bg-link/10"
                      >
                        {org.owner ? "Transfer" : "Hand over"}
                      </button>
                      <button
                        onClick={() => openEdit(org)}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => toggleActive(org)}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                      >
                        {org.isActive === false ? "Activate" : "Deactivate"}
                      </button>
                      <button
                        onClick={() => setDeleting(org)}
                        className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm font-bold capitalize text-destructive hover:bg-destructive/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold capitalize text-muted-foreground">
            Page {page} of {totalPages} · {total} organizations
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={loading || page <= 1}
              className="rounded-lg border border-border px-4 py-2 text-sm font-bold capitalize text-muted-foreground disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={loading || page >= totalPages}
              className="rounded-lg border border-border px-4 py-2 text-sm font-bold capitalize text-muted-foreground disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Handover modal */}
      {handover && handoverForm && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-card rounded-xl border border-border max-w-lg w-full mx-4 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            {!handoverResult ? (
              <form onSubmit={reviewHandover} className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {handover.owner ? "Transfer" : "Hand over"} “{handover.name}”
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {handover.owner
                      ? `Current owner: ${handover.owner.name}. Their manage rights will be removed after the handover.`
                      : "This organization is platform-managed. The person below becomes its owner."}
                  </p>
                </div>

                {err && (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">
                    {err}
                  </div>
                )}

                <div>
                  <label className={labelCls}>Owner name</label>
                  <input
                    value={handoverForm.name}
                    onChange={(e) => setHandoverForm((f) => ({ ...f, name: e.target.value }))}
                    className={inputCls}
                    placeholder="e.g. Ahmed Khan"
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Email</label>
                    <input
                      type="email"
                      value={handoverForm.email}
                      onChange={(e) => setHandoverForm((f) => ({ ...f, email: e.target.value }))}
                      className={inputCls}
                      placeholder="owner@example.com"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Phone</label>
                    <input
                      type="tel"
                      value={handoverForm.phone}
                      onChange={(e) => setHandoverForm((f) => ({ ...f, phone: e.target.value }))}
                      className={inputCls}
                      placeholder="0300 1234567"
                    />
                  </div>
                </div>
                <p className="text-sm font-semibold text-muted-foreground">
                  Give at least one. The owner can sign in with either the email address or the phone number.
                </p>

                <label className="flex items-start gap-2 text-sm font-bold text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={handoverForm.resetExistingPassword}
                    onChange={(e) => setHandoverForm((f) => ({ ...f, resetExistingPassword: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 accent-[var(--link)]"
                  />
                  <span>
                    If this person already has an account, replace its password with a temporary one.
                    Leave unchecked to keep their existing password.
                  </span>
                </label>

                <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">
                  The temporary password is shown once. Share it privately. The owner will be asked to
                  choose a new password the first time they sign in.
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={closeHandover}
                    className="rounded-lg border border-border px-5 py-2.5 text-sm font-bold capitalize text-muted-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      handingOver ||
                      !handoverForm.name.trim() ||
                      (!handoverForm.email.trim() && !handoverForm.phone.trim())
                    }
                    className={btnCls}
                  >
                    {handingOver ? "Handing over..." : "Review handover"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-foreground">Handover complete</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    “{handoverResult.organization.name}” now belongs to {handoverResult.owner.name}.
                    {handoverResult.accountCreated
                      ? " A new account was created."
                      : " Their existing account was linked."}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                  <div>
                    <p className={labelCls}>Login email</p>
                    <p className="text-sm font-bold text-foreground break-all">
                      {handoverResult.loginIdentifiers.email || "—"}
                    </p>
                  </div>
                  <div>
                    <p className={labelCls}>Login phone</p>
                    <p className="text-sm font-bold text-foreground">
                      {handoverResult.loginIdentifiers.phone || "—"}
                    </p>
                  </div>
                  {handoverResult.temporaryPassword ? (
                    <div>
                      <p className={labelCls}>Temporary password</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-bold text-foreground">
                          {handoverResult.temporaryPassword}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyValue(handoverResult.temporaryPassword, "Temporary password")}
                          className="rounded-lg border border-border px-3 py-2 text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                        >
                          Copy
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-warning">
                        This value will not be shown again. The owner must change it after signing in.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-muted-foreground">
                      {handoverResult.mustChangePassword
                        ? "Their existing password was left unchanged, but they will be asked to change it on their next sign-in."
                        : "This person already had a password, so it was left unchanged. They can sign in with their existing password."}
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button type="button" onClick={closeHandover} className={btnCls}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmingHandover}
        title={handover?.owner ? "Transfer organization" : "Hand over organization"}
        message={
          handover && handoverForm
            ? `Give "${handover.name}" to ${handoverForm.name.trim()}${
                handoverForm.email.trim() || handoverForm.phone.trim()
                  ? ` (${handoverForm.email.trim() || handoverForm.phone.trim()})`
                  : ""
              }? Their account becomes the sole owner; any current owner or admin loses manage rights.`
            : ""
        }
        confirmLabel="Yes, hand over"
        onConfirm={submitHandover}
        onCancel={() => setConfirmingHandover(false)}
      />

      {/* Edit modal */}
      {editing && form && (
        <div className="fixed inset-0 z-[9997] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <form onSubmit={save} className="bg-card rounded-xl border border-border max-w-lg w-full mx-4 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="text-lg font-bold text-foreground">Edit Organization</h3>
              <p className="text-sm text-muted-foreground">Full supervisory control — every field is editable here.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Name</label>
                <input aria-label="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputCls} required minLength={2} />
              </div>
              <div>
                <label className={labelCls}>Short Name</label>
                <input aria-label="Short Name" value={form.shortName} onChange={(e) => setForm((f) => ({ ...f, shortName: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select aria-label="Category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={inputCls}>
                <option value="">— None —</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Organization type</label>
              <select aria-label="Organization type"
                value={form.orgType}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    orgType: e.target.value,
                    typeDetails: emptyTypeDetails(e.target.value),
                  }))
                }
                className={inputCls}
              >
                {ORG_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>
            {fieldsForOrgType(form.orgType).length > 0 ? (
              <div className="rounded-xl border border-border bg-background p-3 sm:col-span-2">
                <p className={labelCls}>{orgTypeLabel(form.orgType)} details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {fieldsForOrgType(form.orgType).map((field) => (
                    <div key={field.key}>
                      <label className={labelCls}>{field.label}</label>
                      {field.type === "select" ? (
                        <select aria-label={field.label}
                          value={form.typeDetails[field.key] || ""}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, typeDetails: { ...f.typeDetails, [field.key]: e.target.value } }))
                          }
                          className={inputCls}
                        >
                          <option value="">— Select —</option>
                          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      ) : (
                        <input aria-label={field.label}
                          type={field.type === "number" ? "number" : "text"}
                          value={form.typeDetails[field.key] || ""}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, typeDetails: { ...f.typeDetails, [field.key]: e.target.value } }))
                          }
                          className={inputCls}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <label className={labelCls}>Description</label>
              <textarea aria-label="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Website</label>
              <input value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} placeholder="https://..." className={inputCls} />
            </div>
            <label className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                className="h-4 w-4 accent-[var(--link)]"
              />
              Active (visible on the site)
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => { setEditing(null); setForm(null); }}
                className="rounded-lg border border-border px-5 py-2.5 text-sm font-bold capitalize text-muted-foreground"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving || form.name.trim().length < 2} className={btnCls}>
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {reviewing ? (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md rounded-xl border border-border bg-card p-6">
            <h3 className="text-lg font-bold text-foreground">
              {reviewing.decision === "approve" ? "Approve" : reviewing.decision === "reject" ? "Reject" : "Reset"} verification
            </h3>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">{reviewing.org.name}</p>
            <label className={`mt-4 ${labelCls}`}>Note (optional, stored in the audit log)</label>
            <textarea aria-label="Note (optional, stored in the audit log)"
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
              rows={3}
              maxLength={500}
              className={inputCls}
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-lg border border-border px-5 py-2.5 text-sm font-bold capitalize text-muted-foreground"
              >
                Cancel
              </button>
              <button type="button" onClick={submitReview} disabled={saving} className={btnCls}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleting)}
        variant="danger"
        title="Delete organization"
        message={deleting ? `"${deleting.name}" can only be deleted if it has no teams and no sub-organizations.` : ""}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

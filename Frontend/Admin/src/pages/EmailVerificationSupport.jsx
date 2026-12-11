import React, { useEffect, useState } from "react";
import api from "../services/api";

const errorText = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong";

/**
 * Support view for the email-only verification gate. Shows each User's
 * emailVerified state and lets staff mark an address verified for genuine
 * delivery failures. The backend writes an audit entry for every override,
 * including no-ops; this screen never issues or displays a verification code.
 */
export default function EmailVerificationSupport() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noteFor, setNoteFor] = useState(null);
  const [note, setNote] = useState("");

  const load = async () => {
    setBusy(true);
    setError("");
    try {
      const params = { page, limit: 25, search: term };
      if (filter) params.emailVerified = filter;
      const { data } = await api.get("/admin/users", { params });
      setUsers(data?.users || []);
      setTotal(data?.total || 0);
      setPages(data?.pages || 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, term, filter]);

  const markVerified = async (user) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(`/admin/users/${user._id}/mark-email-verified`, { note });
      setNotice(data?.message || "Email marked verified. The override was audited.");
      setNoteFor(null);
      setNote("");
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-0">
      <div className="mb-8">
        <h1 className="text-3xl font-bold capitalize text-foreground">
          Email verification support
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {total} user account{total === 1 ? "" : "s"}. Marking an email verified manually is
          recorded in the audit log. Phone numbers are never verified by this app.
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-xl border border-success/40 bg-success/5 p-4 text-sm text-success">
          {notice}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          aria-label="Search users"
          placeholder="Search name or email…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              setPage(1);
              setTerm(search);
            }
          }}
          className="min-w-64 flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
        />
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setTerm(search);
          }}
          className="rounded-lg px-4 py-3 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
        >
          Search
        </button>
        <select
          aria-label="Email verification filter"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
        >
          <option value="">All users</option>
          <option value="false">Unverified</option>
          <option value="true">Verified</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-sm font-bold capitalize text-muted-foreground">
              <th className="p-3 text-left">User</th>
              <th className="p-3 text-left">Email</th>
              <th className="p-3 text-left">Email verified</th>
              <th className="p-3 text-left">Phone</th>
              <th className="p-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id} className="border-t border-border">
                <td className="p-3 font-bold text-foreground">{user.name || "—"}</td>
                <td className="p-3 text-muted-foreground">{user.email || "—"}</td>
                <td className="p-3">
                  <span
                    data-testid={`email-verified-${user._id}`}
                    className={`rounded-full px-3 py-1 text-sm font-bold capitalize ${
                      user.emailVerified
                        ? "bg-success/15 text-success"
                        : "bg-link/15 text-link"
                    }`}
                  >
                    {user.emailVerified ? "Verified" : "Not verified"}
                  </span>
                </td>
                <td className="p-3 text-muted-foreground">Not verified</td>
                <td className="p-3">
                  {user.emailVerified ? (
                    <span className="text-sm text-muted-foreground">—</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || noteFor === user._id}
                      onClick={() => {
                        setNoteFor(user._id);
                        setNote("");
                      }}
                      className="rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                    >
                      Mark verified
                    </button>
                  )}
                  {noteFor === user._id && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        aria-label={`Support note for ${user.name || user.email}`}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        maxLength={500}
                        placeholder="Why? (audited)"
                        className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => markVerified(user)}
                        className="rounded-lg bg-foreground px-3 py-2 text-sm font-bold capitalize text-background disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteFor(null)}
                        className="text-sm font-bold capitalize text-muted-foreground underline"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!users.length && !busy && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-sm text-muted-foreground">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-sm font-bold text-muted-foreground">
          <button type="button" disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages || busy} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchPlayers, createPlayer, updatePlayer, updatePlayerStats, deletePlayer, bulkDeletePlayers } from "../store/slices/playersSlice";
import { fetchTeams } from "../store/slices/teamSlice";
import { Link } from "react-router-dom";
import { useToast } from "../components/Toast";
import ConfirmModal from "../components/ConfirmModal";
import PlayerForm from "@shared/components/PlayerForm";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";

export default function ManagePlayers() {
  const dispatch = useDispatch();
  const { players, loading, pagination } = useSelector((state) => state.players);
  const { teams } = useSelector((state) => state.teams);
  const [search, setSearch] = useState("");
  const [filterTeam, setFilterTeam] = useState("");
  const [filterCampus, setFilterCampus] = useState("");
  const [page, setPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingData, setEditingData] = useState({});
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const { showToast } = useToast();
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null, variant: 'danger' });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(fetchPlayers({ page, search: debouncedSearch, team: filterTeam, Campus: filterCampus }));
  }, [dispatch, page, debouncedSearch, filterTeam, filterCampus]);

  useEffect(() => {
    dispatch(fetchTeams());
  }, [dispatch]);

  useEffect(() => {
    setSelectedPlayers([]);
  }, [players]);

  const onSubmit = async (data) => {
    try {
      if (editingId) {
        // unwrap() makes a rejected thunk throw here. Without it the edit form
        // closed even when the server refused the save (for example a 400 from
        // validation), so the failure was invisible and impossible to retry.
        await dispatch(updatePlayer({ id: editingId, data })).unwrap();
        setEditingId(null);
        setEditingData({});
      } else {
        await dispatch(createPlayer(data)).unwrap();
      }
    } catch (err) {
      console.error(err);
      const fallback = editingId ? "Failed to update player" : "Failed to create player";
      showToast(typeof err === "string" && err.trim() ? err : fallback, 'error');
    }
  };

  const handleEdit = (p) => {
    setEditingId(p._id);
    setEditingData({
      name: p.name,
      playingRole: p.playingRole || p.role || "",
      battingPosition: p.battingPosition || "",
      battingStyle: p.battingStyle || "",
      bowlingStyle: p.bowlingStyle || "",
      imageUrl: p.imageUrl || "",
      phone: p.phone || "",
      jerseyNumber: p.jerseyNumber != null ? String(p.jerseyNumber) : "",
      isPartTimeBowler: Boolean(p.isPartTimeBowler),
      team: p.team?._id || p.team || "",
      category: p.category || "Other",
      subCategory: p.subCategory || "",
      ageGroup: p.ageGroup || "Open",
      organization: p.organization || "",
      address: p.address || { town: "", district: "", city: "", province: "" },
      locationRefs: p.locationRefs || {},
      locationLabels: p.locationLabels || {},
      gallery: p.gallery || [],
      videos: p.videos || [],
      socialLinks: p.socialLinks || {},
      privacy: p.privacy || {},
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingData({});
  };

  const handleDelete = (id) => {
    setConfirmModal({ open: true, title: 'Delete Player', message: 'Delete this player?', confirmLabel: 'Delete', variant: 'danger', onConfirm: async () => {
      setConfirmModal({ open: false });
      try {
        // unwrap() surfaces a refusal, such as a player with match records (B16),
        // which used to fail silently and leave the player on screen unexplained.
        await dispatch(deletePlayer(id)).unwrap();
      } catch (err) {
        showToast(typeof err === "string" && err.trim() ? err : "Failed to delete player", 'error');
      }
    } });
  };

  const handleSelectPlayer = (playerId) => {
    setSelectedPlayers((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleSelectAll = () => {
    if (selectedPlayers.length === players.length) {
      setSelectedPlayers([]);
    } else {
      setSelectedPlayers(players.map((p) => p._id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedPlayers.length === 0) {
      showToast("Please select players to delete", 'warning');
      return;
    }
    setConfirmModal({ open: true, title: 'Bulk Delete Players', message: `Are you sure you want to delete ${selectedPlayers.length} player(s)? This action cannot be undone.`, confirmLabel: 'Delete All', variant: 'danger', onConfirm: async () => { setConfirmModal({ open: false }); doBulkDelete(); } });
  };

  const doBulkDelete = async () => {
    try {
      setBulkDeleting(true);
      // Without unwrap() a refused request still reported success.
      await dispatch(bulkDeletePlayers(selectedPlayers)).unwrap();
      showToast(`Successfully deleted ${selectedPlayers.length} player(s)`, 'success');
      setSelectedPlayers([]);
      dispatch(fetchPlayers({ page, search: debouncedSearch, team: filterTeam, Campus: filterCampus }));
    } catch (err) {
      console.error(err);
      showToast(typeof err === "string" && err.trim() ? err : "Error deleting players", 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="min-w-0">
      {/* Header */}
      <div className="mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-4xl lg:text-5xl font-bold text-foreground">
            PLAYER REGISTRY
          </h1>
          <p className="text-muted-foreground mt-2 font-medium">
            Manage your league's official talent pool
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/admin/bulk-import"
            className="px-6 py-3 rounded-lg font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Bulk Import
          </Link>
          <button
            onClick={() => {
              setEditingId(null);
              setEditingData({});
            }}
            className="px-6 py-3 rounded-lg font-semibold text-sm shadow-cric-accent/40 transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
          >
            Assign Entry
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        {/* Left Side: Filter & Form Sidebar */}
        <div className="xl:col-span-1 space-y-6">
          {/* Add/Edit Form */}
          <div className="bg-card rounded-xl p-6 border border-border">
            <h2 className="text-sm font-bold text-foreground capitalize mb-6 pb-4 border-b border-border">
              {editingId ? "Edit Personnel" : "Draft New Player"}
            </h2>
            <PlayerForm
              mode="admin"
              onSubmit={onSubmit}
              teams={teams}
              loading={loading}
              editingId={editingId}
              defaultValues={editingData}
              onCancel={cancelEdit}
            />
          </div>

          {/* Quick Filters */}
          <div className="bg-card rounded-xl p-6 border border-border">
            <h2 className="text-sm font-bold text-foreground capitalize mb-6 pb-4 border-b border-border">
              Advanced Filters
            </h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="players-filter-team" className="block text-sm font-bold capitalize text-muted-foreground mb-2">
                  Filter by Franchise
                </label>
                <select
                  id="players-filter-team"
                  value={filterTeam}
                  onChange={(e) => {
                    setFilterTeam(e.target.value);
                    setPage(1);
                  }}
                  className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
                >
                  <option value="">All Regions</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="players-filter-campus" className="block text-sm font-bold capitalize text-muted-foreground mb-2">
                  Campus Location
                </label>
                <input
                  id="players-filter-campus"
                  value={filterCampus}
                  onChange={(e) => {
                    setFilterCampus(e.target.value);
                    setPage(1);
                  }}
                  className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors"
                  placeholder="Filter by campus..."
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Player Grid */}
        <div className="xl:col-span-3">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-foreground capitalize mb-4">
              Talent Roster ({pagination.totalPlayers || 0})
            </h2>
            <div className="relative">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                aria-label="Search players"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-6 py-4 bg-card border border-border rounded-xl outline-none focus:ring-4 focus:ring-link/10 focus:border-link font-bold text-foreground transition-colors"
                placeholder="Search players..."
              />
            </div>
          </div>

          {/* Bulk Delete Actions */}
          {selectedPlayers.length > 0 && (
            <div className="mb-6 p-4 bg-link/5 border border-link/20 rounded-xl flex items-center justify-between">
              <span className="text-sm font-bold text-foreground capitalize">
                {selectedPlayers.length} Selected
              </span>
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleting}
                className="px-6 py-3 bg-destructive hover:bg-destructive/90 disabled:opacity-50 disabled:cursor-not-allowed text-destructive-foreground rounded-xl font-bold text-sm capitalize transition-colors active:scale-95"
              >
                {bulkDeleting ? "Deleting..." : `Delete Selected (${selectedPlayers.length})`}
              </button>
            </div>
          )}

          {loading && players.length === 0 && (
            <div className="text-center py-20">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-link border-t-transparent"></div>
              <p className="mt-4 text-sm font-bold text-muted-foreground capitalize">
                Accessing Records...
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {players.map((p) => (
              <div
                key={p._id}
                className={`bg-card rounded-xl shadow-xl border transition-all ${selectedPlayers.includes(p._id)
                    ? "border-link ring-2 ring-link/20"
                    : "border-border hover:border-border"
                  }`}
              >
                <div className="p-6">
                  <div className="flex items-start gap-4 mb-4">
                    <input
                      type="checkbox"
                      checked={selectedPlayers.includes(p._id)}
                      onChange={() => handleSelectPlayer(p._id)}
                      aria-label={`Select ${p.name}`}
                      className="mt-1 w-5 h-5 rounded border-border text-link focus:ring-link cursor-pointer"
                    />
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-16 h-16 rounded-xl object-cover border-2 border-border"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl flex items-center justify-center font-bold text-lg border-2 border-border bg-muted text-foreground">
                        {p.name?.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/admin/players/${p._id}`}
                        className="text-base font-bold text-foreground hover:text-link transition-colors truncate block"
                      >
                        {p.name}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-bold text-muted-foreground">
                        <span>{p.role || "Prospect"}</span>
                        <BattingPositionBadge value={p.battingPosition} />
                      </p>
                      <p className="text-sm font-bold text-link mt-1">
                        {p.team?.name || "Free Agent"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-background rounded-xl p-3 border border-border">
                      <label htmlFor={`runs-${p._id}`} className="block text-sm font-bold capitalize text-muted-foreground">
                        Total Runs
                      </label>
                      <input
                        id={`runs-${p._id}`}
                        type="number"
                        defaultValue={p.stats?.runs || 0}
                        onBlur={(e) =>
                          dispatch(
                            updatePlayerStats({
                              id: p._id,
                              stats: { ...p.stats, runs: +e.target.value },
                            })
                          )
                        }
                        className="w-full bg-transparent font-bold text-foreground outline-none focus:text-link transition-colors"
                      />
                    </div>
                    <div className="bg-background rounded-xl p-3 border border-border">
                      <label htmlFor={`wickets-${p._id}`} className="block text-sm font-bold capitalize text-muted-foreground">
                        Wickets
                      </label>
                      <input
                        id={`wickets-${p._id}`}
                        type="number"
                        defaultValue={p.stats?.wickets || 0}
                        onBlur={(e) =>
                          dispatch(
                            updatePlayerStats({
                              id: p._id,
                              stats: { ...p.stats, wickets: +e.target.value },
                            })
                          )
                        }
                        className="w-full bg-transparent font-bold text-foreground outline-none focus:text-destructive transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to={`/admin/players/${p._id}`}
                      className="flex-1 py-2.5 bg-background hover:bg-link hover:text-link-foreground text-muted-foreground font-bold text-sm capitalize rounded-xl transition-colors border border-border text-center"
                    >
                      Profile
                    </Link>
                    <button
                      onClick={() => handleEdit(p)}
                      className="flex-1 py-2.5 bg-background hover:bg-link hover:text-link-foreground text-muted-foreground font-bold text-sm capitalize rounded-xl transition-colors border border-border"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(p._id)}
                      aria-label="Delete player"
                      className="px-3 py-2.5 bg-background hover:bg-destructive/90 hover:text-destructive-foreground text-muted-foreground font-bold rounded-xl transition-colors border border-border"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {players.length === 0 && !loading && (
            <div className="text-center py-20 bg-card rounded-xl border border-border">
              <p className="text-sm font-bold text-muted-foreground capitalize">
                No Personnel Recorded
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Try adjusting your filters or search criteria.
              </p>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2 sm:gap-4">
              <button
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={page === 1}
                className="px-3 sm:px-6 py-2 sm:py-3 bg-card border border-border rounded-xl hover:bg-background disabled:opacity-30 disabled:cursor-not-allowed text-sm sm:text-sm font-bold capitalize transition-colors text-foreground"
              >
                Prev
              </button>
              <span className="text-sm sm:text-sm font-bold text-muted-foreground whitespace-nowrap">
                Page {pagination.currentPage} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage((prev) => Math.min(prev + 1, pagination.totalPages))}
                disabled={page === pagination.totalPages}
                className="px-3 sm:px-6 py-2 sm:py-3 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed text-sm sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
      <ConfirmModal
        open={confirmModal.open}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        variant={confirmModal.variant}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal({ open: false })}
      />
    </div>
  );
}

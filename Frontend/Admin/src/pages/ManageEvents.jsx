import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { fetchTeams } from "../store/slices/teamSlice";
import api from "../services/api";
import EventSquadSelection from "../components/EventSquadSelection";
import ChangePlayerModal from "../components/ChangePlayerModal";
import OrganizationPicker from "../components/OrganizationPicker";
import { useToast } from "../components/Toast";
import ConfirmModal from "../components/ConfirmModal";
import LocationSelect from "../../../Shared/components/LocationSelect.jsx";
import { Icon } from "@shared/ui/icons";

const EVENT_TYPES = [
    { value: "single-match", label: "Single Match", icon: "bat", desc: "One standalone match" },
    { value: "series", label: "Series", icon: "calendar", desc: "2+ teams, multiple matches" },
    { value: "tri-series", label: "Tri-Series", icon: "triangle", desc: "3 teams competing" },
    { value: "tournament", label: "Tournament", icon: "trophy", desc: "League/Knockout format" },
    { value: "league", label: "League", icon: "chart", desc: "Round-robin format" },
    { value: "world-cup", label: "World Cup", icon: "globe", desc: "Global championship" },
    { value: "champions-trophy", label: "Champions Trophy", icon: "crown", desc: "Top teams invitational" },
];

export default function ManageEvents() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { teams } = useSelector((state) => state.teams);
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [filterType, setFilterType] = useState("");
    const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm();
    const selectedType = watch("eventType");
    const selectedFormat = watch("format");
    const selectedTeams = watch("teams") || [];
    const selectedTotalTeams = watch("totalTeams");
    const selectedTotalMatches = watch("totalMatches");
    const [orgSelection, setOrgSelection] = useState({ id: null, name: "" });
    const [locationRefs, setLocationRefs] = useState({});
    const [locationLabels, setLocationLabels] = useState({});

    const EXPECTED_MULTI_TEAM_TYPES = ["series", "tri-series", "tournament", "world-cup", "champions-trophy", "league"];
    const expectedTeams = selectedType === "single-match"
        ? 2
        : (selectedType && EXPECTED_MULTI_TEAM_TYPES.includes(selectedType) ? Number(selectedTotalTeams) || 0 : 0);
    const teamsReady = !selectedType || (expectedTeams > 0 && selectedTeams.length === expectedTeams);

    // Event Squad Modal State
    const [showEventSquadModal, setShowEventSquadModal] = useState(false);
    const [eventSquadEvent, setEventSquadEvent] = useState(null);
    const [eventSquadTeam, setEventSquadTeam] = useState(null);

    // Change Player Modal State
    const [showChangePlayerModal, setShowChangePlayerModal] = useState(false);
    const [changePlayerEvent, setChangePlayerEvent] = useState(null);
    const [changePlayerTeam, setChangePlayerTeam] = useState(null);
    const [changePlayerSquad, setChangePlayerSquad] = useState(null);
    const { showToast } = useToast();
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null, variant: 'danger' });

    useEffect(() => {
        loadEvents();
        dispatch(fetchTeams());
    }, [dispatch]);

    const loadEvents = async () => {
        try {
            const res = await api.get("/events");
            setEvents(res.data);
        } catch (err) { console.error(err); } finally { setLoading(false); }
    };

    const openEventSquadModal = (eventObj, team) => {
        setEventSquadEvent(eventObj);
        setEventSquadTeam(team);
        setShowEventSquadModal(true);
    };

    const openChangePlayerModal = (eventObj, team, squad) => {
        setChangePlayerEvent(eventObj);
        setChangePlayerTeam(team);
        setChangePlayerSquad(squad);
        setShowChangePlayerModal(true);
    };

    const onSubmit = async (data) => {
        const teamCount = Array.isArray(data.teams) ? data.teams.length : 0;
        if (teamCount < 2) {
            showToast("At least 2 teams are required for every event type", 'error');
            return;
        }
        try {
            setLoading(true);
            data.organization = orgSelection.id || "";
            if (Object.values(locationRefs).some(Boolean)) {
                data.locationRefs = locationRefs;
            }
            let eventId = editingId;
            if (editingId) {
                await api.put(`/events/${editingId}`, data);
                setEditingId(null);
            } else {
                const res = await api.post("/events", data);
                eventId = res.data.event?._id;

                // Auto-create matches for series if we have exactly 2 teams and placeholders were filled
                if (data.eventType === 'series' && data.seriesMatches && data.teams?.length === 2 && eventId) {
                    for (let i = 0; i < data.seriesMatches.length; i++) {
                        const mData = data.seriesMatches[i];
                        if (!mData.date) continue; // Skip if date wasn't provided
                        
                        const startAt = new Date(`${mData.date}T${mData.time || '10:00'}`);
                        const matchPayload = {
                            title: `${data.name} - Match ${i + 1}`,
                            venue: mData.venue || data.venue || "",
                            matchType: data.format || "T20",
                            matchCategory: data.category || "Other",
                            category: data.category || "Other",
                            organization: orgSelection.name || data.organization || "",
                            address: data.address || {},
                            ...(data.locationRefs ? { locationRefs: data.locationRefs } : {}),
                            startAt,
                            teams: data.teams,
                            tournamentId: eventId,
                            series: data.name,
                            seriesMatchNumber: i + 1
                        };
                        try {
                            await api.post("/matches", matchPayload);
                        } catch (err) {
                            console.error(`Failed to create Match ${i+1}`, err);
                        }
                    }
                }
            }
            reset();
            setOrgSelection({ id: null, name: "" });
            setLocationRefs({});
            setLocationLabels({});
            setShowForm(false);
            loadEvents();
        } catch (err) {
            console.error(err);
            showToast(err.response?.data?.message || "Failed to save event", 'error');
        } finally { setLoading(false); }
    };

    const onEdit = (ev) => {
        setEditingId(ev._id);
        setShowForm(true);
        setValue("name", ev.name);
        setValue("shortName", ev.shortName);
        setValue("eventType", ev.eventType);
        setValue("format", ev.format);
        setValue("startDate", ev.startDate?.substring(0, 10));
        setValue("endDate", ev.endDate?.substring(0, 10));
        setValue("venue", ev.venue || "");
        setValue("description", ev.description || "");
        setValue("teams", ev.teams?.map(t => t._id || t));
        setValue("totalTeams", ev.totalTeams || ev.teams?.length || "");
        setValue("category", ev.category);
        setValue("subCategory", ev.subCategory);
        setValue("ageGroup", ev.ageGroup);
        const orgVal = ev.organization || null;
        const orgId = typeof orgVal === "string"
            ? (/^[0-9a-f]{24}$/i.test(orgVal) ? orgVal : null)
            : (orgVal?._id || null);
        const orgName = typeof orgVal === "string" ? orgVal : (orgVal?.name || "");
        setOrgSelection({ id: orgId, name: orgName });
        setValue("organization", orgId || "");
        setValue("address", ev.address || { town: "", district: "", city: "", province: "", country: "Pakistan" });
        setLocationRefs(ev.locationRefs || {});
        setLocationLabels(ev.locationLabels || {});
    };

    const onDelete = (id) => {
        setConfirmModal({ open: true, title: 'Delete Event', message: 'Delete this event and all its matches?', confirmLabel: 'Delete', variant: 'danger', onConfirm: async () => { setConfirmModal({ open: false }); try { await api.delete(`/events/${id}`); loadEvents(); } catch (err) { showToast('Failed to delete event', 'error'); } } });
    };

    const handleFeature = async (ev) => {
        try {
            await api.patch(`/events/${ev._id}/featured`);
            showToast(ev.isFeatured ? 'Event unfeatured' : 'Event featured', 'success');
            loadEvents();
        } catch (err) {
            showToast(err.response?.data?.message || err.message || 'Failed to update featured status', 'error');
        }
    };

    const openSquadForm = async (ev, teamId) => {
        navigate(`/admin/events/${ev._id}/squad/${teamId}`);
    };

    const filtered = filterType ? events.filter(e => e.eventType === filterType) : events;

    return (
        <div className="space-y-6 bg-background min-h-screen p-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-night p-6 rounded-2xl shadow-xl text-night-foreground">
                <div>
                    <h2 className="text-2xl font-black tracking-tight">Manage Events</h2>
                    <p className="text-night-muted text-sm mt-1 font-medium">Single matches, series, tournaments & championships</p>
                </div>
                <button
                    onClick={() => { setShowForm(!showForm); setEditingId(null); setOrgSelection({ id: null, name: "" }); reset(); }}
                    className="px-5 py-2.5 bg-link hover:bg-link/90 text-link-foreground rounded-xl font-black text-sm capitalize shadow-lg transition-all"
                >
                    {showForm ? "✕ Cancel" : "+ Create Event"}
                </button>
            </div>

            {/* Event type filter: one slim select (like the User app's FilterBar), not a row of pills. */}
            <div className="flex items-center gap-2">
                <select
                    aria-label="Event type"
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className={`min-h-11 cursor-pointer rounded-full border py-2 pl-4 pr-4 text-base font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${filterType ? "border-link bg-link/10 text-link" : "border-input bg-card text-foreground hover:bg-accent"}`}
                >
                    <option value="">All events ({events.length})</option>
                    {EVENT_TYPES.map(et => (
                        <option key={et.value} value={et.value}>
                            {et.label} ({events.filter(e => e.eventType === et.value).length})
                        </option>
                    ))}
                </select>
            </div>

            {/* Create/Edit Form */}
            {showForm && (
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-border">
                    <div className="bg-night px-6 py-4">
                        <h3 className="text-night-foreground font-black capitalize text-sm">{editingId ? "Edit Event" : "Create New Event"}</h3>
                    </div>
                    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                        {/* Event Type Selector */}
                        <div>
                            <label className="text-sm font-black text-muted-foreground block mb-2">Event Type *</label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
                                {EVENT_TYPES.map(et => (
                                    <label key={et.value} className={`p-3 rounded-xl border-2 cursor-pointer transition-all text-center ${selectedType === et.value ? "border-link bg-link/10" : "border-border hover:border-border"}`}>
                                        <input type="radio" value={et.value} {...register("eventType", { required: true })} className="hidden" />
                                        <span className="text-2xl block"><Icon name={et.icon} /></span>
                                        <span className="text-sm font-bold text-foreground block mt-1">{et.label}</span>
                                        <span className="text-sm text-muted-foreground">{et.desc}</span>
                                    </label>
                                ))}
                            </div>
                            {errors.eventType && <p className="text-destructive text-sm mt-1">Event type is required</p>}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Event Name *</label>
                                <input {...register("name", { required: true })} placeholder="e.g., Pakistan Super League 2026" className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                            </div>
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Short Name</label>
                                <input {...register("shortName")} placeholder="e.g., PSL 2026" className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Format</label>
                                <select aria-label="Format" {...register("format")} className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground">
                                    {["T20", "ODI", "T10", "Test", "6 Overs", "8 Overs", "Tape Ball"].map(f => <option key={f} value={f}>{f}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Start Date</label>
                                <input aria-label="Start Date" type="date" {...register("startDate", { required: true })} className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                            </div>
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">End Date</label>
                                <input aria-label="End Date" type="date" {...register("endDate", { required: true })} className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                            </div>
                        </div>

                        {/* Overs field for Tape Ball */}
                        {selectedFormat === "Tape Ball" && (
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Overs Per Innings *</label>
                                <input aria-label="Overs Per Innings" type="number" {...register("overs", { min: 1, max: 20 })} min="1" max="20" placeholder="e.g., 6, 8, 10" className="w-full md:w-1/3 p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                                <p className="text-sm text-muted-foreground mt-1">How many overs per innings for Tape Ball matches? (1-20)</p>
                            </div>
                        )}

                        {/* Total Matches (for series/tournaments) */}
                        {selectedType && selectedType !== "single-match" && (
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Total Matches in Series *</label>
                                <input aria-label="Total Matches in Series" type="number" {...register("totalMatches", { min: 1 })} min="1" placeholder="e.g., 5" className="w-full md:w-1/3 p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                                <p className="text-sm text-muted-foreground mt-1">How many matches will be played in this series/tournament?</p>
                            </div>
                        )}

                        {/* Total Teams (multi-team formats; the exact count must be selected below) */}
                        {selectedType && selectedType !== "single-match" && (
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Total Teams *</label>
                                <input aria-label="Total Teams" type="number" {...register("totalTeams", { min: 2, valueAsNumber: true })} min="2" placeholder="e.g., 8" className="w-full md:w-1/3 p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                                <p className="text-sm text-muted-foreground mt-1">Declared target team count. You must select exactly this many teams below.</p>
                            </div>
                        )}

                        {/* Deep Categorization Section */}
                        <div className="bg-link/50 p-6 rounded-2xl border border-link/30 space-y-4">
                            <h4 className="text-sm font-black text-foreground capitalize flex items-center gap-2">
                                <span className="text-lg"><Icon name="tag" /></span> Deep Categorization
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">Category</label>
                                    <select aria-label="Category" {...register("category")} className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground focus:ring-2 ring-link/20">
                                        {["School", "College", "University", "Organization", "Business", "Industry", "Club", "International", "Other"].map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">Sub-Category / Level</label>
                                    <input {...register("subCategory")} placeholder="e.g., Primary, CS, Engineering" className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground" />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">Age Group</label>
                                    <select aria-label="Age Group" {...register("ageGroup")} className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground">
                                        {["U-10", "U-13", "U-15", "U-17", "U-19", "Open"].map(a => <option key={a} value={a}>{a}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-black text-muted-foreground block mb-1">Parent Organization / Institution</label>
                                <OrganizationPicker
                                    value={orgSelection.id}
                                    valueName={orgSelection.name}
                                    onChange={(id, name) => {
                                        setOrgSelection({ id, name });
                                        setValue("organization", id || "");
                                    }}
                                />
                                <input type="hidden" {...register("organization")} />
                                <p className="text-sm text-muted-foreground mt-1">Drill down to any depth — or add a new sub-organization inline.</p>
                            </div>
                        </div>

                        {/* Location / Address Section */}
                        <div className="bg-muted p-6 rounded-2xl border border-border space-y-4">
                            <h4 className="text-sm font-black text-foreground capitalize flex items-center gap-2">
                                <span className="text-lg"><Icon name="pin" /></span> Location Details
                            </h4>
                            <LocationSelect
                                compact
                                value={locationRefs}
                                labels={locationLabels}
                                legacyHint={
                                    !locationRefs.cityId && (watch("address.city") || watch("address.province"))
                                        ? [watch("address.city"), watch("address.province")].filter(Boolean).join(", ")
                                        : ""
                                }
                                onChange={(refs, labels) => {
                                    setLocationRefs(refs);
                                    setLocationLabels(labels);
                                    for (const key of ["town", "district", "city", "province"]) {
                                        setValue(`address.${key}`, labels[key] || "");
                                    }
                                }}
                            />
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">Town / Area</label>
                                    <input {...register("address.town")} placeholder="e.g., North Nazimabad" className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground" />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">District</label>
                                    <input {...register("address.district")} placeholder="e.g., Central" className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground" />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">City</label>
                                    <input {...register("address.city")} placeholder="e.g., Karachi" className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground" />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-muted-foreground block mb-1">Province</label>
                                    <input {...register("address.province")} placeholder="e.g., Sindh" className="w-full p-3 bg-white border border-border rounded-xl font-bold text-foreground" />
                                </div>
                            </div>
                        </div>

                        {/* Dynamic Placeholders for Series Matches */}
                        {selectedType === "series" && selectedTotalMatches > 0 && (
                            <div className="bg-muted p-4 border border-border rounded-xl space-y-3">
                                <h4 className="text-sm font-black text-foreground mb-2">Match Schedule Configuration</h4>
                                <p className="text-sm text-muted-foreground mb-4">Set dates, times, and venues for each match in the series to auto-create them.</p>
                                {[...Array(parseInt(selectedTotalMatches) || 0)].map((_, i) => (
                                    <div key={i} className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white border border-border rounded-lg shadow-sm focus-within:ring-2 ring-link/20">
                                        <div>
                                            <label className="text-sm font-bold capitalize text-muted-foreground block mb-1">Match {i + 1} Date</label>
                                            <input aria-label={`Match ${i + 1} Date`} type="date" {...register(`seriesMatches.${i}.date`)} className="w-full p-2 bg-muted border border-border rounded text-sm font-bold text-foreground focus:outline-none" />
                                        </div>
                                        <div>
                                            <label className="text-sm font-bold text-muted-foreground block mb-1">Time (Local)</label>
                                            <input aria-label="Time (Local)" type="time" {...register(`seriesMatches.${i}.time`)} className="w-full p-2 bg-muted border border-border rounded text-sm font-bold text-foreground focus:outline-none" />
                                        </div>
                                        <div>
                                            <label className="text-sm font-bold text-muted-foreground block mb-1">Venue</label>
                                            <input type="text" {...register(`seriesMatches.${i}.venue`)} placeholder="e.g., Gaddafi Stadium" className="w-full p-2 bg-muted border border-border rounded text-sm font-bold text-foreground focus:outline-none" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div>
                            <label className="text-sm font-black text-muted-foreground block mb-1">Venue</label>
                            <input {...register("venue")} placeholder="e.g., National Stadium, Karachi" className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                        </div>

                        {/* Teams (shown for every event type; single-match = exactly 2) */}
                        {selectedType && (
                            <>
                                <div>
                                    <label className="text-sm font-black capitalize text-muted-foreground block mb-2">
                                        Teams *{" "}
                                        <span className={`ml-1 px-2 py-0.5 rounded-full text-sm font-black capitalize ${selectedTeams.length === expectedTeams && expectedTeams > 0 ? "bg-success/5 text-success" : "bg-warning-soft text-warning"}`}>
                                            Selected: {selectedTeams.length} / {selectedType === "single-match" ? 2 : (selectedTotalTeams || 0)} teams
                                        </span>
                                    </label>
                                    <div className="max-h-48 overflow-y-auto border rounded-xl p-3 space-y-2 bg-muted">
                                        {teams.map(team => (
                                            <label key={team._id} className="flex items-center gap-3 p-2 bg-white rounded-lg border border-border cursor-pointer hover:bg-link/10">
                                                <input type="checkbox" value={team._id} {...register("teams")} className="w-4 h-4" />
                                                {team.logo && <img src={team.logo} alt={team.name} className="w-6 h-6 rounded object-cover" />}
                                                <span className="text-sm font-bold text-foreground">{team.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                    {selectedTeams.length !== expectedTeams && (
                                        <p className="text-warning text-sm mt-1 font-bold">
                                            {expectedTeams === 0
                                                ? selectedType === "single-match"
                                                    ? "A single match requires exactly 2 teams"
                                                    : "Enter the total number of teams above to enable event creation"
                                                : `Select exactly ${expectedTeams} teams to enable event creation`}
                                        </p>
                                    )}
                                </div>
                            </>
                        )}

                        <div>
                            <label className="text-sm font-black text-muted-foreground block mb-1">Description</label>
                            <textarea {...register("description")} rows={2} placeholder="Brief description of the event" className="w-full p-3 bg-muted border border-border rounded-xl font-bold text-foreground" />
                        </div>

                        <div className="flex gap-3 pt-4 border-t items-center">
                            <button type="submit" disabled={loading || !teamsReady} className="flex-1 bg-night hover:bg-night/90 text-night-foreground py-3 rounded-xl font-black text-sm capitalize shadow-xl disabled:opacity-50 disabled:cursor-not-allowed">
                                {loading ? "Saving..." : editingId ? "Update Event" : "Create Event"}
                            </button>
                            {editingId && (
                                <button type="button" onClick={() => { setEditingId(null); setOrgSelection({ id: null, name: "" }); reset(); }} className="px-6 py-3 bg-muted hover:bg-accent text-muted-foreground rounded-xl font-black text-sm capitalize">
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            )}

            {/* Events List */}
            <div className="space-y-4">
                {loading && events.length === 0 ? (
                    <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-cric-accent border-t-transparent rounded-full animate-spin" /></div>
                ) : filtered.length === 0 ? (
                    <div className="bg-white rounded-2xl shadow-xl p-16 text-center border border-border">
                        <span className="text-5xl block mb-4"><Icon name="bat" /></span>
                        <h4 className="text-xl font-black text-foreground">No Events Found</h4>
                        <p className="text-muted-foreground text-sm mt-2">Create your first event to get started</p>
                    </div>
                ) : (
                    filtered.map(ev => {
                        const et = EVENT_TYPES.find(t => t.value === ev.eventType);
                        const squadReady = (ev.eventSquads || []).filter(s => s.players?.length >= 11).length;
                        const totalTeams = ev.teams?.length || 0;
                        return (
                            <div key={ev._id} className="bg-white rounded-2xl shadow-lg overflow-hidden border border-border hover:shadow-xl transition-all">
                                <div className="p-5">
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-4">
                                            {ev.logo ? (
                                                <img src={ev.logo} alt={ev.name} className="w-14 h-14 rounded-xl object-cover border-2 border-border" />
                                            ) : (
                                                <div className="w-14 h-14 rounded-xl bg-night flex items-center justify-center text-white font-black text-xl">
                                                    <Icon name={et?.icon || "bat"} />
                                                </div>
                                            )}
                                            <div>
                                                <h4 className="font-black text-lg text-foreground capitalize tracking-tight">{ev.name}</h4>
                                                <div className="flex items-center gap-3 mt-1">
                                                    <span className="px-2 py-0.5 bg-link/10 text-link rounded-full text-sm font-bold capitalize">{et?.label}</span>
                                                    <span className="px-2 py-0.5 bg-link/10 text-link rounded-full text-sm font-bold capitalize">{ev.format}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-sm font-bold capitalize ${ev.status === "live" ? "bg-destructive/10 text-destructive" : ev.status === "completed" ? "bg-success/5 text-success" : "bg-link/10 text-link"}`}>{ev.status}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${squadReady >= totalTeams && totalTeams > 0 ? "bg-success/5 text-success" : "bg-warning-soft text-warning"}`}>
                                            Squads: {squadReady}/{totalTeams}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm mb-4">
                                        <div><span className="text-muted-foreground font-bold block">Teams</span><span className="text-foreground font-black">{totalTeams}</span></div>
                                        <div><span className="text-muted-foreground font-bold block">Matches</span><span className="text-foreground font-black">{ev.totalMatches || 0} planned</span></div>
                                        <div><span className="text-muted-foreground font-bold block">Created</span><span className="text-foreground font-black">{ev.matches?.length || 0}</span></div>
                                        <div><span className="text-muted-foreground font-bold block">Start</span><span className="text-foreground font-black">{ev.startDate ? new Date(ev.startDate).toLocaleDateString() : "TBD"}</span></div>
                                        <div><span className="text-muted-foreground font-bold block">Venue</span><span className="text-foreground font-black truncate">{ev.venue || "TBD"}</span></div>
                                    </div>

                                    {/* Squad Warning */}
                                    {["series", "tri-series", "tournament", "world-cup", "champions-trophy", "league"].includes(ev.eventType) && squadReady < totalTeams && (
                                        <div className="bg-warning-soft border border-warning/40 rounded-xl p-3 mb-4 flex items-center gap-3">
                                            <span className="text-xl"><Icon name="warning" /></span>
                                            <div>
                                                <p className="text-sm font-bold text-warning">Squad selection pending</p>
                                                <p className="text-sm text-warning">Please select 11-20 players for each team in this event</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Action Buttons */}
                                    <div className="flex flex-wrap gap-2">
                                        <Link to={`/admin/events/${ev._id}`} className="px-3 py-1.5 bg-night hover:bg-night/90 text-night-foreground rounded-lg text-sm font-bold transition-colors">
                                            <Icon name="list" /> View Details
                                        </Link>
                                        {/* Squad buttons for multi-team events */}
                                        {["series", "tri-series", "tournament", "world-cup", "champions-trophy", "league"].includes(ev.eventType) && ev.teams?.map(team => {
                                            const teamId = team._id || team;
                                            const teamSquad = ev.eventSquads?.find(s => (s.team?._id || s.team) === teamId);
                                            const isReady = teamSquad?.players?.length >= 11;
                                            return (
                                                <button key={teamId} onClick={() => openEventSquadModal(ev, team)}
                                                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${isReady ? "bg-success/5 border border-success/40 text-success hover:bg-success/5" : "bg-warning-soft border border-warning/40 text-warning hover:bg-warning-soft"}`}>
                                                    {(team.shortName || team.name || "Team").substring(0, 15)} Squad {isReady ? `✓ (${teamSquad.players.length})` : "✗"}
                                                </button>
                                            );
                                        })}
                                        <button onClick={() => handleFeature(ev)}
                                                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${ev.isFeatured ? "bg-warning-soft border border-warning/40 text-warning hover:bg-warning/20" : "bg-muted border border-border text-muted-foreground hover:bg-accent"}`}>
                                                    {ev.isFeatured ? "★ Featured" : "☆ Feature"}
                                                </button>
                                        <button onClick={() => onEdit(ev)} className="px-3 py-1.5 bg-link/10 border border-link/30 text-link hover:bg-link/10 rounded-lg text-sm font-bold transition-colors">✎ Edit</button>
                                        <button onClick={() => onDelete(ev._id)} className="px-3 py-1.5 bg-destructive/10 border border-destructive/40 text-destructive hover:bg-destructive/10 rounded-lg text-sm font-bold transition-colors">Delete</button>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Event Squad Selection Modal */}
            {showEventSquadModal && eventSquadEvent && eventSquadTeam && (
                <EventSquadSelection
                    event={eventSquadEvent}
                    team={eventSquadTeam}
                    onClose={() => setShowEventSquadModal(false)}
                    onSuccess={loadEvents}
                />
            )}

            {/* Change Player Modal */}
            {showChangePlayerModal && changePlayerEvent && changePlayerTeam && changePlayerSquad && (
                <ChangePlayerModal
                    event={changePlayerEvent}
                    team={changePlayerTeam}
                    currentSquad={changePlayerSquad}
                    onClose={() => setShowChangePlayerModal(false)}
                    onSuccess={loadEvents}
                />
            )}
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

import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { AGE_GROUPS, BATTING_POSITION_OPTIONS, BATTING_STYLES, BOWLING_STYLES, PLAYER_CATEGORIES, PLAYING_ROLES } from "../lib/playerFields";
import LocationSelect from "../../../Shared/components/LocationSelect.jsx";

// The quick "enlist" modal. It posts to the same self-service endpoint as
// /my-players and, like it, has no team picker: squad membership is granted by a
// manager of that team. Sending `team` here would now be rejected by the server
// with a 400, and before Phase 5 it silently let any signed-in user drop a
// player into an arbitrary squad.
export default function CreatePlayerProfile({ onSuccess, onCancel }) {
  const [form, setForm] = useState({
    name: "",
    playingRole: "",
    battingPosition: "",
    battingStyle: "",
    bowlingStyle: "",
    imageUrl: "",
    category: "Other",
    subCategory: "",
    ageGroup: "Open",
    organization: "",
    "address.town": "",
    "address.district": "",
    "address.city": "",
    "address.province": "",
    locationRefs: { countryId: null, provinceId: null, districtId: null, cityId: null, townId: null },
    locationLabels: { country: "", province: "", district: "", city: "", town: "" },
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [success, setSuccess] = useState(false);

  const set = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setErr(null);
    setLoading(true);
    try {
      const payload = { ...form };
      payload.address = {
        town: form.locationLabels.town || form["address.town"],
        district: form.locationLabels.district || form["address.district"],
        city: form.locationLabels.city || form["address.city"],
        province: form.locationLabels.province || form["address.province"],
        country: form.locationLabels.country || "Pakistan",
      };
      delete payload["address.town"];
      delete payload["address.district"];
      delete payload["address.city"];
      delete payload["address.province"];
      // Drop the empty selects rather than sending "" for an optional enum.
      for (const key of ["playingRole", "battingPosition", "battingStyle", "bowlingStyle", "subCategory", "imageUrl", "organization"]) {
        if (!payload[key]) delete payload[key];
      }
      for (const key of Object.keys(payload.address)) {
        if (!payload.address[key]) delete payload.address[key];
      }
      if (!Object.keys(payload.address).length) delete payload.address;
      await api.post("/players", payload);
      setSuccess(true);
      setTimeout(() => onSuccess?.(), 1500);
    } catch (error) {
      setErr(error.response?.data?.message || "Failed to create player profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/70 px-4 py-8 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card">
        <div className="bg-link px-6 py-5 text-link-foreground flex items-center justify-between">
          <h2 className="text-sm font-bold">Create Player Profile</h2>
          <button type="button" onClick={onCancel} className="rounded-lg bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20">Close</button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-5">
          {success && (
            <div className="bg-success/10 border border-success/40 rounded-xl p-4 text-center">
              <p className="text-sm font-bold text-success">Player profile created successfully!</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Full Name</label>
            <input value={form.name} onChange={set("name")} required placeholder="Enter full name" className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors" />
          </div>

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Playing Role</label>
            <select aria-label="Playing Role" value={form.playingRole} onChange={set("playingRole")} className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground">
              <option value="">Select Role</option>
              {PLAYING_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Batting Position</label>
            <select aria-label="Batting Position" value={form.battingPosition} onChange={set("battingPosition")} className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground">
              <option value="">Not set</option>
              {BATTING_POSITION_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Batting Style</label>
            <select aria-label="Batting Style" value={form.battingStyle} onChange={set("battingStyle")} className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground">
              <option value="">Select Style</option>
              {BATTING_STYLES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Bowling Style</label>
            <select aria-label="Bowling Style" value={form.bowlingStyle} onChange={set("bowlingStyle")} className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground">
              <option value="">Select Style</option>
              {BOWLING_STYLES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="rounded-xl border border-border bg-background px-4 py-3">
            <p className="text-sm font-bold text-muted-foreground">Team assignment comes later</p>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              A new profile starts as a free agent. A manager of the team you want to play for adds
              you to the squad, so rosters stay with the people who actually run them.{" "}
              <Link to="/my-players" className="font-bold text-link underline">
                Manage your profiles
              </Link>
            </p>
          </div>

          <div>
            <label className="block text-sm font-bold text-muted-foreground mb-2">Photo URL</label>
            <input value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://..." className="w-full p-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-link outline-none font-bold text-foreground transition-colors" />
          </div>

          <div className="bg-background p-4 rounded-xl border border-border space-y-3">
            <label className="block text-sm font-bold text-muted-foreground mb-1">Categorization</label>
            <select aria-label="Categorization" value={form.category} onChange={set("category")} className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground">
              {PLAYER_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={form.subCategory} onChange={set("subCategory")} placeholder="Sub-Category (e.g. CS, Eng)" className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground" />
            <select aria-label="Age group" value={form.ageGroup} onChange={set("ageGroup")} className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground">
              {AGE_GROUPS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <input value={form.organization} onChange={set("organization")} placeholder="Institution Name" className="w-full p-2 bg-card border border-border rounded-lg text-sm font-bold text-foreground" />
          </div>

          <div className="bg-background p-4 rounded-xl border border-border">
            <label className="block text-sm font-bold text-muted-foreground mb-2">Location</label>
            <LocationSelect
              compact
              value={form.locationRefs}
              labels={form.locationLabels}
              legacyHint={[form["address.city"], form["address.district"]].filter(Boolean).join(", ")}
              onChange={(refs, labels) =>
                setForm((prev) => ({ ...prev, locationRefs: refs, locationLabels: labels }))
              }
            />
          </div>

          {err && <p className="text-destructive text-sm font-bold">{err}</p>}

          <button type="submit" disabled={loading} className="w-full py-4 bg-link hover:bg-link/90 text-link-foreground font-bold text-sm capitalize rounded-xl transition-colors active:scale-95 disabled:opacity-60">
            {loading ? "Creating..." : success ? "Done!" : "Enlist Player"}
          </button>
        </form>
      </div>
    </div>
  );
}
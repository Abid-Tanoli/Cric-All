import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import api from '../../../services/api';
import PhotoInput from '../../../../../Shared/components/PhotoInput.jsx';
import LocationSelect from '../../../../../Shared/components/LocationSelect.jsx';
import { TEAM_ROLES } from '../../../../../Shared/orgTypes.js';
import { Icon } from "@shared/ui/icons";

const CATEGORIES = ["School", "College", "University", "Organization", "Business", "Industry", "Club", "Corporate", "Academy", "International", "Other"];
const AGE_GROUPS = ["U-10", "U-13", "U-15", "U-17", "U-19", "Open"];

export default function TeamForm({ editMode, currentTeam, onSave, onCancel }) {
  const { register, handleSubmit, reset, setValue, watch } = useForm();
  const [activeTab, setActiveTab] = useState('basic');
  const [organizations, setOrganizations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [freeAgents, setFreeAgents] = useState([]);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [playerSearch, setPlayerSearch] = useState('');
  const [squadPlayers, setSquadPlayers] = useState([]);
  const [locationData, setLocationData] = useState(null);
  const [locationRefs, setLocationRefs] = useState({});
  const [locationLabels, setLocationLabels] = useState({});
  const [loading, setLoading] = useState(false);
  const [orgChain, setOrgChain] = useState([]);

  const [mediaItems, setMediaItems] = useState([]);
  const [videoItems, setVideoItems] = useState([]);
  const [social, setSocial] = useState({ facebook: "", instagram: "", twitter: "", youtube: "", whatsapp: "" });
  const [privacy, setPrivacy] = useState({ contactInfo: "public", socialLinks: "public", location: "public" });

  const selectedCategory = watch('category');

  useEffect(() => {
    fetchOrganizations();
    fetchCategories();
    fetchFreeAgents();
  }, []);

  useEffect(() => {
    if (selectedCategory && categories.length > 0) {
      const cat = categories.find(c => c.name === selectedCategory);
      if (cat) {
        setValue('categoryRef', cat._id);
        if (!editMode) loadRootOrgs(cat._id);
      }
    } else {
      setOrgChain([]);
    }
  }, [selectedCategory, categories, editMode]);

  useEffect(() => {
    if (editMode && currentTeam) {
      setValue('name', currentTeam.name);
      setValue('shortName', currentTeam.shortName);
      setValue('category', currentTeam.category || 'Other');
      setValue('teamRole', currentTeam.teamRole || '1st XI');
      setValue('categoryRef', currentTeam.categoryRef?._id || '');
      setValue('subCategory', currentTeam.subCategory || '');
      setValue('ageGroup', currentTeam.ageGroup || 'Open');
      setValue('organization', currentTeam.organization || '');
      setValue('organizationRef', currentTeam.organizationRef?._id || '');
      setValue('branchName', currentTeam.branchName || '');
      setValue('ownername', currentTeam.ownername || '');
      setValue('logo', currentTeam.logo || '');
      setValue('establishedYear', currentTeam.establishedYear || '');
      setValue('homeGround', currentTeam.homeGround || '');
      setValue('teamColorPrimary', currentTeam.teamColorPrimary || '#00a650');
      setValue('teamColorSecondary', currentTeam.teamColorSecondary || '#003087');
      setValue('fullAddress', currentTeam.fullAddress || '');
      setValue('city', currentTeam.address?.city || currentTeam.city || '');
      setLocationRefs(currentTeam.locationRefs || {});
      setLocationLabels(currentTeam.locationLabels || {});
      setValue('area', currentTeam.area || '');
      setValue('latitude', currentTeam.latitude || '');
      setValue('longitude', currentTeam.longitude || '');
      setValue('googleMapsUrl', currentTeam.googleMapsUrl || '');
      setValue('placeId', currentTeam.placeId || '');
      setValue('phone', currentTeam.phone || '');
      setValue('email', currentTeam.email || '');
      setValue('website', currentTeam.website || '');
      setMediaItems((currentTeam.media || []).map(m => ({ url: m.url || '', caption: m.caption || '' })));
      setVideoItems((currentTeam.videos || []).map(v => ({ url: v.url || '', title: v.title || '' })));
      setSocial({ facebook: '', instagram: '', twitter: '', youtube: '', whatsapp: '', ...(currentTeam.socialLinks || {}) });
      setPrivacy({ contactInfo: 'public', socialLinks: 'public', location: 'public', ...(currentTeam.privacy || {}) });
      setSelectedPlayers(currentTeam.players?.map(p => p._id) || []);
      // Terminal A: keep the populated squad around so the Captain / Vice-Captain
      // selects can show names without another request.
      setSquadPlayers((currentTeam.players || []).filter(p => p && typeof p === 'object'));
      setValue('captain', currentTeam.captain?._id || currentTeam.captain || '');
      setValue('viceCaptain', currentTeam.viceCaptain?._id || currentTeam.viceCaptain || '');

      const orgId = currentTeam.organizationRef?._id || currentTeam.organizationRef;
      if (orgId) loadOrgChainForEdit(orgId);
    }
  }, [editMode, currentTeam, setValue, categories]);

  const loadRootOrgs = async (categoryId) => {
    try {
      const res = await api.get(`/organizations/roots?category=${categoryId}`);
      const roots = Array.isArray(res.data) ? res.data : [];
      setOrgChain(roots.length > 0 ? [{ level: 0, orgs: roots, selected: null }] : []);
    } catch (e) { console.error(e); }
  };

  const loadOrgChainForEdit = async (orgId) => {
    try {
      const res = await api.get(`/organizations/${orgId}/chain`);
      const chain = Array.isArray(res.data) ? res.data : [];
      if (chain.length === 0) return;

      const newChain = [];
      for (let i = 0; i < chain.length; i++) {
        if (i === 0) {
          const rootRes = await api.get(`/organizations/roots?category=${chain[i].category?._id || chain[i].category}`);
          const roots = Array.isArray(rootRes.data) ? rootRes.data : [];
          const selected = roots.find(r => r._id === chain[i]._id) || chain[i];
          newChain.push({ level: 0, orgs: roots, selected });
        } else {
          const childRes = await api.get(`/organizations/${chain[i - 1]._id}/children`);
          const children = Array.isArray(childRes.data) ? childRes.data : [];
          const selected = children.find(c => c._id === chain[i]._id) || chain[i];
          newChain.push({ level: i, orgs: children, selected });
        }
      }
      setOrgChain(newChain);
      setValue('organizationRef', chain[chain.length - 1]._id);
    } catch (e) { console.error(e); }
  };

  const handleOrgSelect = async (levelIndex, orgId) => {
    const selectedOrg = orgChain[levelIndex].orgs.find(o => o._id === orgId);
    const newChain = orgChain.slice(0, levelIndex + 1);
    newChain[levelIndex] = { ...newChain[levelIndex], selected: selectedOrg };

    if (selectedOrg) {
      try {
        const res = await api.get(`/organizations/${orgId}/children`);
        const children = Array.isArray(res.data) ? res.data : [];
        if (children.length > 0) {
          newChain.push({ level: levelIndex + 1, orgs: children, selected: null });
        }
      } catch (e) { console.error(e); }
      setValue('organizationRef', orgId);
    } else {
      setValue('organizationRef', '');
    }

    setOrgChain(newChain);
  };

  const fetchOrganizations = async () => {
    try {
      const res = await api.get('/organizations');
      setOrganizations(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/team-categories');
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  const fetchFreeAgents = async () => {
    try {
      const res = await api.get('/players/free-agents');
      setFreeAgents(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  const handleLocationSearch = async () => {
    const query = watch('fullAddress') || watch('city') || '';
    if (!query) return;
    try {
      const res = await api.get(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${import.meta.env.VITE_GOOGLE_MAPS_KEY || ''}`);
      if (res.data?.results?.[0]) {
        const place = res.data.results[0];
        setLocationData({
          fullAddress: place.formatted_address,
          latitude: place.geometry.location.lat,
          longitude: place.geometry.location.lng,
          placeId: place.place_id,
          googleMapsUrl: `https://www.google.com/maps/place/?q=place_id:${place.place_id}`,
        });
        setValue('fullAddress', place.formatted_address);
        setValue('latitude', place.geometry.location.lat);
        setValue('longitude', place.geometry.location.lng);
        setValue('placeId', place.place_id);
        setValue('googleMapsUrl', `https://www.google.com/maps/place/?q=place_id:${place.place_id}`);
      }
    } catch (e) { console.error(e); }
  };

  const togglePlayerSelection = (playerId) => {
    setSelectedPlayers((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      data.players = selectedPlayers;
      // Don't leave a C/VC pointing at a player who is no longer in the squad.
      if (data.captain && !selectedPlayers.includes(data.captain)) data.captain = '';
      if (data.viceCaptain && !selectedPlayers.includes(data.viceCaptain)) data.viceCaptain = '';
      data.media = mediaItems;
      data.videos = videoItems;
      data.socialLinks = social;
      data.privacy = privacy;
      if (locationData) {
        data.latitude = locationData.latitude;
        data.longitude = locationData.longitude;
        data.googleMapsUrl = locationData.googleMapsUrl;
        data.placeId = locationData.placeId;
        data.fullAddress = locationData.fullAddress;
      }
      // Only send the tree selection when something was actually chosen, so a
      // plain edit never rewrites a team's existing place fields.
      if (Object.values(locationRefs).some(Boolean)) {
        data.locationRefs = locationRefs;
        data.locationLabels = locationLabels;
        data.address = {
          country: locationLabels.country || 'Pakistan',
          town: locationLabels.town || '',
          district: locationLabels.district || '',
          city: locationLabels.city || '',
          province: locationLabels.province || '',
        };
      }
      await onSave(data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const filteredFreeAgents = freeAgents.filter(p =>
    p.name.toLowerCase().includes(playerSearch.toLowerCase())
  );

  // Roster options for the C/VC selects, resolved from whichever source knows
  // the player (the populated squad on edit, or the free-agent list).
  const playerOptions = selectedPlayers.map(pid =>
    squadPlayers.find(p => String(p._id) === String(pid)) ||
    freeAgents.find(p => String(p._id) === String(pid)) ||
    { _id: pid, name: pid }
  );

  const tabs = [
    { key: 'basic', label: 'Basic Info' },
    { key: 'location', label: 'Location & Contact' },
    { key: 'media', label: 'Media & Social' },
    { key: 'players', label: 'Players' },
    { key: 'stats', label: 'Stats & Ranking' },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-1">
        {tabs.map(tab => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-6 py-3 font-bold text-xs uppercase tracking-wider transition-all rounded-t-xl ${
              activeTab === tab.key
                ? 'bg-cric-accent text-cric-on-accent'
                : 'text-cric-muted hover:text-cric-text hover:bg-cric-bg'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Basic Info */}
      {activeTab === 'basic' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Category *</label>
                <select {...register('category', { required: true })} className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Team role</label>
                <select
                  {...register('teamRole')}
                  defaultValue={editMode && currentTeam?.teamRole ? currentTeam.teamRole : '1st XI'}
                  className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                >
                  {TEAM_ROLES.map(role => <option key={role} value={role}>{role}</option>)}
                </select>
              </div>
          </div>

          {selectedCategory && (
            <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
              <h4 className="text-xs font-black text-cric-text uppercase tracking-widest mb-4 flex items-center gap-2">
                <Icon name="building" /> Organization / Institution Hierarchy — {selectedCategory}
              </h4>
              <p className="text-xs text-cric-muted mb-4">
                Select the organization chain from top to bottom. Each level filters the next.
                You can stop at any level — the deepest selected org becomes the parent.
              </p>
              <div className="space-y-4">
                {orgChain.map((level, i) => (
                  <div key={i}>
                    <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">
                      {i === 0 ? 'Main Organization' : `Sub Level ${i}`}
                    </label>
                    <select
                      value={level.selected?._id || ''}
                      onChange={(e) => handleOrgSelect(i, e.target.value)}
                      className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                    >
                      <option value="">-- Select --</option>
                      {level.orgs.map(org => (
                        <option key={org._id} value={org._id}>{org.name}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {orgChain.length > 0 && (
                  <p className="text-xs text-cric-muted italic">
                    Chain: {orgChain.filter(l => l.selected).map(l => l.selected?.name).join(' → ')}
                  </p>
                )}
                {orgChain.length === 0 && (
                  <p className="text-xs text-cric-muted italic">No organizations found. You can type one below or leave empty.</p>
                )}
              </div>
              <input type="hidden" {...register('organizationRef')} />
              <input type="hidden" {...register('categoryRef')} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div>
                  <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">OR Type Organization Name (free text)</label>
                  <input {...register('organization')} placeholder="e.g., BanoQabil, Al-Khidmat" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Branch / Campus Name</label>
                  <input {...register('branchName')} placeholder="e.g., North Campus, Gulberg" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Team Name *</label>
              <input {...register('name', { required: true })} placeholder="Team Name" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Short Name</label>
              <input {...register('shortName')} placeholder="Short Name" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Established Year</label>
              <input {...register('establishedYear')} type="number" placeholder="2024" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Home Ground</label>
              <input {...register('homeGround')} placeholder="Home Ground" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Primary Color</label>
              <input {...register('teamColorPrimary')} type="color" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-2 h-12" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Secondary Color</label>
              <input {...register('teamColorSecondary')} type="color" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-2 h-12" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Logo</label>
              <PhotoInput
                value={watch('logo') || ''}
                onChange={(url) => setValue('logo', url)}
                disabled={loading}
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Owner Name</label>
              <input {...register('ownername')} placeholder="Owner" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Age Group</label>
              <select {...register('ageGroup')} className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text">
                {AGE_GROUPS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Sub Category</label>
              <input {...register('subCategory')} placeholder="e.g., Pre-Medical" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Location & Contact */}
      {activeTab === 'location' && (
        <div className="space-y-6">
          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4">Location tree</h4>
            <LocationSelect
              compact
              value={locationRefs}
              labels={locationLabels}
              legacyHint={
                !locationRefs.cityId && (currentTeam?.address?.city || watch('city'))
                  ? [currentTeam?.address?.city || watch('city'), currentTeam?.address?.province].filter(Boolean).join(', ')
                  : ''
              }
              onChange={(refs, labels) => {
                setLocationRefs(refs);
                setLocationLabels(labels);
                if (labels.city) setValue('city', labels.city);
              }}
            />
          </div>

          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="pin" /> Google Maps Location</h4>
            <div className="flex gap-4 mb-4">
              <input
                {...register('fullAddress')}
                placeholder="Search address or school/college name..."
                className="flex-1 bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
              />
              <button
                type="button"
                onClick={handleLocationSearch}
                className="bg-cric-accent hover:bg-[#e55a2b] text-cric-on-accent font-black text-xs uppercase tracking-widest rounded-xl px-6 py-3 transition-all"
              >
                Search
              </button>
            </div>
            {(locationData || watch('latitude')) && (
              <div className="mt-4">
                <div className="h-48 bg-cric-bg rounded-xl overflow-hidden mb-2">
                  <iframe
                    width="100%"
                    height="100%"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${watch('latitude') || locationData?.latitude},${watch('longitude') || locationData?.longitude}&z=15&output=embed`}
                  />
                </div>
              <p className="text-xs text-cric-muted">
                Lat: {watch('latitude') || locationData?.latitude}, Lng: {watch('longitude') || locationData?.longitude}
                </p>
              </div>
            )}
            <input {...register('placeId')} type="hidden" />
            <input {...register('googleMapsUrl')} type="hidden" />
            <input {...register('latitude')} type="hidden" />
            <input {...register('longitude')} type="hidden" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">City</label>
              <input {...register('city')} placeholder="City" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Area / Locality</label>
              <input {...register('area')} placeholder="Area" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Phone</label>
              <input {...register('phone')} placeholder="Phone" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Email</label>
              <input {...register('email')} type="email" placeholder="Email" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Website</label>
            <input {...register('website')} placeholder="Website URL" className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text" />
          </div>
        </div>
      )}

      {/* Tab 3: Media & Social */}
      {activeTab === 'media' && (
        <div className="space-y-6">
          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="image" /> Photo Gallery</h4>
            <div className="space-y-3">
              {mediaItems.map((item, idx) => (
                <div key={idx} className="flex flex-col md:flex-row md:items-center gap-3 bg-cric-card rounded-xl p-4 border border-cric-border">
                  <div className="flex-1">
                    <PhotoInput
                      value={item.url || ''}
                      onChange={(url) => {
                        const next = [...mediaItems];
                        next[idx] = { ...next[idx], url };
                        setMediaItems(next);
                      }}
                      disabled={loading}
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      value={item.caption || ''}
                      onChange={(e) => {
                        const next = [...mediaItems];
                        next[idx] = { ...next[idx], caption: e.target.value };
                        setMediaItems(next);
                      }}
                      placeholder="Caption"
                      className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaItems(mediaItems.filter((_, i) => i !== idx))}
                    className="text-red-600 hover:text-red-800 font-black text-xs uppercase tracking-widest"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMediaItems([...mediaItems, { url: '', caption: '' }])}
              className="mt-3 bg-cric-card hover:bg-cric-bg border border-cric-border text-cric-text font-black text-xs uppercase tracking-widest rounded-xl px-4 py-2 transition-all"
            >
              + Add Photo
            </button>
          </div>

          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="video" /> Videos</h4>
            <div className="space-y-3">
              {videoItems.map((item, idx) => (
                <div key={idx} className="flex flex-col md:flex-row md:items-center gap-3 bg-cric-card rounded-xl p-4 border border-cric-border">
                  <div className="flex-1">
                    <input
                      value={item.url || ''}
                      onChange={(e) => {
                        const next = [...videoItems];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setVideoItems(next);
                      }}
                      placeholder="Video URL (YouTube / direct)"
                      className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      value={item.title || ''}
                      onChange={(e) => {
                        const next = [...videoItems];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setVideoItems(next);
                      }}
                      placeholder="Title"
                      className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setVideoItems(videoItems.filter((_, i) => i !== idx))}
                    className="text-red-600 hover:text-red-800 font-black text-xs uppercase tracking-widest"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setVideoItems([...videoItems, { url: '', title: '' }])}
              className="mt-3 bg-cric-card hover:bg-cric-bg border border-cric-border text-cric-text font-black text-xs uppercase tracking-widest rounded-xl px-4 py-2 transition-all"
            >
              + Add Video
            </button>
          </div>

          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="link" /> Social Links</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ['facebook', 'Facebook Profile URL'],
                ['instagram', 'Instagram Profile URL'],
                ['twitter', 'X / Twitter Profile URL'],
                ['youtube', 'YouTube Channel URL'],
                ['whatsapp', 'WhatsApp Number / Link'],
              ].map(([key, ph]) => (
                <div key={key}>
                  <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">{key}</label>
                  <input
                    value={social[key] || ''}
                    onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
                    placeholder={ph}
                    className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-2"><Icon name="lock" /> Profile Privacy</h4>
            <p className="text-xs text-cric-muted mb-4">
              Choose which sections are visible to the public. Hidden sections only appear for admins.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                ['contactInfo', 'Contact Info (phone, email, website)'],
                ['socialLinks', 'Social Links'],
                ['location', 'Location / Home Ground'],
                ['media', 'Gallery & Videos'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">{label}</label>
                  <select
                    value={privacy[key]}
                    onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.value })}
                    className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text"
                  >
                    <option value="public">Public</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Players */}
      {activeTab === 'players' && (
        <div className="space-y-6">
          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="users" /> Current Squad ({selectedPlayers.length})</h4>

            {/* Captain / Vice-Captain (Terminal A). Labels on the roster, not a
                playing restriction; a specific fixture can still set its own. */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Captain</label>
                <select {...register('captain')} className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text">
                  <option value="">-- None --</option>
                  {playerOptions.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-cric-muted block mb-1">Vice-Captain</label>
                <select {...register('viceCaptain')} className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 text-cric-text">
                  <option value="">-- None --</option>
                  {playerOptions.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {selectedPlayers.length === 0 ? (
                <p className="text-cric-muted text-sm">No players added yet. Select from Free Agents below.</p>
              ) : (
                selectedPlayers.map(pid => {
                  const player = freeAgents.find(p => p._id === pid) || { _id: pid, name: pid, role: '' };
                  return (
                    <div key={pid} className="flex items-center justify-between bg-cric-card rounded-xl px-4 py-3 border border-cric-border">
                      <div>
                        <p className="font-bold text-cric-text">{player.name}</p>
                        <p className="text-xs text-cric-muted">{player.role || 'Player'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePlayerSelection(pid)}
                        className="text-red-600 hover:text-red-800 font-black text-xs uppercase tracking-widest"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-cric-bg rounded-2xl p-6 border border-cric-border">
            <h4 className="font-black text-xs uppercase tracking-widest text-cric-text mb-4"><Icon name="unlock" /> Free Agents</h4>
            <input
              type="text"
              placeholder="Search free agents..."
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              className="w-full bg-cric-card border border-cric-border rounded-xl px-4 py-3 mb-4 text-cric-text"
            />
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredFreeAgents.length === 0 ? (
                <p className="text-cric-muted text-sm">No free agents available.</p>
              ) : (
                filteredFreeAgents.map(player => (
                  <div
                    key={player._id}
                    className="flex items-center justify-between bg-cric-card rounded-xl px-4 py-3 border border-cric-border hover:border-cric-accent transition-all cursor-pointer"
                    onClick={() => togglePlayerSelection(player._id)}
                  >
                    <div>
                      <p className="font-bold text-cric-text">{player.name}</p>
                      <p className="text-xs text-cric-muted">{player.role || 'Player'}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      selectedPlayers.includes(player._id)
                        ? 'bg-green-600 border-green-600'
                        : 'border-slate-300'
                    }`}>
                      {selectedPlayers.includes(player._id) && (
                        <span className="text-white text-xs">✓</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Stats & Ranking */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          {editMode && currentTeam ? (
            <div className="bg-cric-card rounded-2xl p-8 border border-cric-border text-center">
              <p className="text-cric-muted mb-4">View complete stats and rankings on the Team Detail page.</p>
              <p className="text-3xl font-black text-cric-text">{selectedPlayers.length}</p>
              <p className="text-xs text-cric-muted uppercase tracking-widest">Players in Squad</p>
            </div>
          ) : (
            <div className="bg-cric-bg rounded-2xl p-8 border border-cric-border text-center">
              <p className="text-cric-muted">Save the team first to see stats and rankings.</p>
            </div>
          )}
        </div>
      )}

      {/* Submit */}
      <div className="flex gap-3 pt-4 border-t border-cric-border">
        <button
          type="submit"
          disabled={loading}
          className="bg-cric-accent hover:bg-[#e55a2b] text-cric-on-accent font-black text-xs uppercase tracking-widest rounded-xl px-8 py-4 transition-all disabled:opacity-50"
        >
          {loading ? 'Saving...' : editMode ? 'Update Team' : 'Create Team'}
        </button>
        {editMode && (
          <button
            type="button"
            onClick={onCancel}
            className="bg-cric-bg hover:bg-cric-border text-cric-text font-black text-xs uppercase tracking-widest rounded-xl px-8 py-4 transition-all"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

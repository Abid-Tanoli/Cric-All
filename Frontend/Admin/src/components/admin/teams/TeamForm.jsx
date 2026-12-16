import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import api from '../../../services/api';
import PhotoInput from '../../../../../Shared/components/PhotoInput.jsx';
import LocationSelect from '../../../../../Shared/components/LocationSelect.jsx';
import { TEAM_ROLES } from '../../../../../Shared/orgTypes.js';
import { Icon } from "@shared/ui/icons";
import { Button } from "@shared/ui/shadcn";
import { DetailTabs, FormActions } from "@shared/ui/patterns";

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
    if (!categoryId) {
      setOrgChain([]);
      return;
    }
    try {
      const res = await api.get('/organizations/roots', { params: { category: categoryId } });
      const roots = Array.isArray(res.data) ? res.data : [];
      setOrgChain(roots.length > 0 ? [{ level: 0, orgs: roots, selected: null }] : []);
    } catch (e) { console.error(e); }
  };

  // The choices for the first level when editing: the other main organizations
  // of the same category. A main organization without a category has nothing to
  // list beside it, so it is shown alone; asking for roots without a category
  // used to send `?category=undefined`, which the API answered with a 500.
  const rootOptionsFor = async (root) => {
    const category = root.category?._id || root.category;
    if (!category) return [root];
    try {
      const res = await api.get('/organizations/roots', { params: { category } });
      const roots = Array.isArray(res.data) ? res.data : [];
      return roots.some(r => r._id === root._id) ? roots : [root, ...roots];
    } catch (e) {
      console.error(e);
      return [root];
    }
  };

  const loadOrgChainForEdit = async (orgId) => {
    try {
      const res = await api.get(`/organizations/${orgId}/chain`);
      const chain = Array.isArray(res.data) ? res.data : [];
      if (chain.length === 0) return;

      const newChain = [];
      for (let i = 0; i < chain.length; i++) {
        if (i === 0) {
          const roots = await rootOptionsFor(chain[i]);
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
    { key: 'basic', label: 'Details' },
    { key: 'location', label: 'Location' },
    { key: 'media', label: 'Media and social' },
    { key: 'players', label: 'Players' },
    { key: 'stats', label: 'Stats' },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Underline tabs (D3 DetailTabs): the panels below are its content. */}
      <DetailTabs
        label="Team form sections"
        phoneCount={2}
        sticky={false}
        value={activeTab}
        onValueChange={setActiveTab}
        tabs={tabs.map((tab) => ({ value: tab.key, label: tab.label }))}
      >

      {/* Tab 1: Basic Info */}
      {activeTab === 'basic' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">Category *</label>
                <select aria-label="Category" {...register('category', { required: true })} className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">Team role</label>
                <select aria-label="Team role"
                  {...register('teamRole')}
                  defaultValue={editMode && currentTeam?.teamRole ? currentTeam.teamRole : '1st XI'}
                  className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {TEAM_ROLES.map(role => <option key={role} value={role}>{role}</option>)}
                </select>
              </div>
          </div>

          {selectedCategory && (
            <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
              <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground">
                <Icon name="building" /> Organization / Institution Hierarchy — {selectedCategory}
              </h4>
              <p className="text-sm text-muted-foreground mb-4">
                Select the organization chain from top to bottom. Each level filters the next.
                You can stop at any level — the deepest selected org becomes the parent.
              </p>
              <div className="space-y-4">
                {orgChain.map((level, i) => (
                  <div key={i}>
                    <label className="mb-1 block text-sm font-semibold text-foreground">
                      {i === 0 ? 'Main Organization' : `Sub Level ${i}`}
                    </label>
                    <select aria-label={i === 0 ? 'Main Organization' : `Sub Level ${i}`}
                      value={level.selected?._id || ''}
                      onChange={(e) => handleOrgSelect(i, e.target.value)}
                      className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">-- Select --</option>
                      {level.orgs.map(org => (
                        <option key={org._id} value={org._id}>{org.name}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {orgChain.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Chain: {orgChain.filter(l => l.selected).map(l => l.selected?.name).join(' → ')}
                  </p>
                )}
                {orgChain.length === 0 && (
                  <p className="text-sm text-muted-foreground">No organizations found. You can type one below or leave empty.</p>
                )}
              </div>
              <input type="hidden" {...register('organizationRef')} />
              <input type="hidden" {...register('categoryRef')} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-foreground">OR Type Organization Name (free text)</label>
                  <input {...register('organization')} placeholder="e.g., BanoQabil, Al-Khidmat" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-foreground">Branch / Campus Name</label>
                  <input {...register('branchName')} placeholder="e.g., North Campus, Gulberg" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Team Name *</label>
              <input {...register('name', { required: true })} placeholder="Team Name" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Short Name</label>
              <input {...register('shortName')} placeholder="Short Name" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Established Year</label>
              <input aria-label="Established Year" {...register('establishedYear')} type="number" placeholder="2024" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Home Ground</label>
              <input {...register('homeGround')} placeholder="Home Ground" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Primary Color</label>
              <input aria-label="Primary Color" {...register('teamColorPrimary')} type="color" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Secondary Color</label>
              <input aria-label="Secondary Color" {...register('teamColorSecondary')} type="color" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Logo</label>
              <PhotoInput
                value={watch('logo') || ''}
                onChange={(url) => setValue('logo', url)}
                disabled={loading}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Owner Name</label>
              <input {...register('ownername')} placeholder="Owner" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Age Group</label>
              <select aria-label="Age Group" {...register('ageGroup')} className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {AGE_GROUPS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Sub Category</label>
              <input {...register('subCategory')} placeholder="e.g., Pre-Medical" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Location & Contact */}
      {activeTab === 'location' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 font-semibold text-foreground">Location tree</h4>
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

          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="pin" /> Google Maps Location</h4>
            <div className="flex gap-4 mb-4">
              <input
                {...register('fullAddress')}
                placeholder="Search address or school/college name..."
                className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={handleLocationSearch}
                className="font-semibold text-sm rounded-lg px-6 py-3 transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
              >
                Search
              </button>
            </div>
            {(locationData || watch('latitude')) && (
              <div className="mt-4">
                <div className="h-48 bg-background rounded-xl overflow-hidden mb-2">
                  <iframe
                    width="100%"
                    height="100%"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${watch('latitude') || locationData?.latitude},${watch('longitude') || locationData?.longitude}&z=15&output=embed`}
                  />
                </div>
              <p className="text-sm text-muted-foreground">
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
              <label className="mb-1 block text-sm font-semibold text-foreground">City</label>
              <input {...register('city')} placeholder="City" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Area / Locality</label>
              <input {...register('area')} placeholder="Area" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Phone</label>
              <input {...register('phone')} placeholder="Phone" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-foreground">Email</label>
              <input {...register('email')} type="email" placeholder="Email" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-foreground">Website</label>
            <input {...register('website')} placeholder="Website URL" className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </div>
      )}

      {/* Tab 3: Media & Social */}
      {activeTab === 'media' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="image" /> Photo Gallery</h4>
            <div className="space-y-3">
              {mediaItems.map((item, idx) => (
                <div key={idx} className="flex flex-col md:flex-row md:items-center gap-3 bg-card rounded-xl p-4 border border-border">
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
                      className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaItems(mediaItems.filter((_, i) => i !== idx))}
                    className="min-h-11 px-2 text-sm font-semibold text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMediaItems([...mediaItems, { url: '', caption: '' }])}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-border/60"
            >
              <Icon name="plus" /> Add photo
            </button>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="video" /> Videos</h4>
            <div className="space-y-3">
              {videoItems.map((item, idx) => (
                <div key={idx} className="flex flex-col md:flex-row md:items-center gap-3 bg-card rounded-xl p-4 border border-border">
                  <div className="flex-1">
                    <input
                      value={item.url || ''}
                      onChange={(e) => {
                        const next = [...videoItems];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setVideoItems(next);
                      }}
                      placeholder="Video URL (YouTube / direct)"
                      className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                      className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setVideoItems(videoItems.filter((_, i) => i !== idx))}
                    className="min-h-11 px-2 text-sm font-semibold text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setVideoItems([...videoItems, { url: '', title: '' }])}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-border/60"
            >
              + Add Video
            </button>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="link" /> Social Links</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ['facebook', 'Facebook Profile URL'],
                ['instagram', 'Instagram Profile URL'],
                ['twitter', 'X / Twitter Profile URL'],
                ['youtube', 'YouTube Channel URL'],
                ['whatsapp', 'WhatsApp Number / Link'],
              ].map(([key, ph]) => (
                <div key={key}>
                  <label className="mb-1 block text-sm font-semibold text-foreground">{key}</label>
                  <input
                    value={social[key] || ''}
                    onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
                    placeholder={ph}
                    className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-2 flex items-center gap-2 font-semibold text-foreground"><Icon name="lock" /> Profile Privacy</h4>
            <p className="text-sm text-muted-foreground mb-4">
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
                  <label className="mb-1 block text-sm font-semibold text-foreground">{label}</label>
                  <select aria-label={label}
                    value={privacy[key]}
                    onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.value })}
                    className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="users" /> Current Squad ({selectedPlayers.length})</h4>

            {/* Captain / Vice-Captain (Terminal A). Labels on the roster, not a
                playing restriction; a specific fixture can still set its own. */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">Captain</label>
                <select aria-label="Captain" {...register('captain')} className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">-- None --</option>
                  {playerOptions.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">Vice-Captain</label>
                <select aria-label="Vice-Captain" {...register('viceCaptain')} className="w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">-- None --</option>
                  {playerOptions.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {selectedPlayers.length === 0 ? (
                <p className="text-muted-foreground text-sm">No players added yet. Select from Free Agents below.</p>
              ) : (
                // Same lookup as the C/VC selects: the populated squad first,
                // so a squad player shows a name, not an id.
                playerOptions.map(player => {
                  const pid = player._id;
                  return (
                    <div key={pid} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{player.name}</p>
                        <p className="text-sm text-muted-foreground">{player.role || 'Player'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePlayerSelection(pid)}
                        className="min-h-11 px-2 text-sm font-semibold text-destructive hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 sm:p-6">
            <h4 className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Icon name="unlock" /> Free Agents</h4>
            <input
              type="text"
              placeholder="Search free agents..."
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              className="mb-4 w-full min-h-12 rounded-lg border border-input bg-card px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredFreeAgents.length === 0 ? (
                <p className="text-muted-foreground text-sm">No free agents available.</p>
              ) : (
                filteredFreeAgents.map(player => (
                  <button
                    type="button"
                    key={player._id}
                    aria-pressed={selectedPlayers.includes(player._id)}
                    className="flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => togglePlayerSelection(player._id)}
                  >
                    <span>
                      <span className="block font-semibold text-foreground">{player.name}</span>
                      <span className="block text-sm text-muted-foreground">{player.role || 'Player'}</span>
                    </span>
                    <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-full border-2 ${
                      selectedPlayers.includes(player._id)
                        ? 'border-success bg-success text-success-foreground'
                        : 'border-border'
                    }`}>
                      {selectedPlayers.includes(player._id) ? <Icon name="check" /> : null}
                    </span>
                  </button>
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
            <div className="rounded-xl border border-border bg-card p-6 text-center">
              <p className="text-muted-foreground mb-4">View complete stats and rankings on the Team Detail page.</p>
              <p className="text-3xl font-bold text-foreground">{selectedPlayers.length}</p>
              <p className="text-sm text-muted-foreground">Players in Squad</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-background p-6 text-center">
              <p className="text-muted-foreground">Save the team first to see stats and rankings.</p>
            </div>
          )}
        </div>
      )}

      </DetailTabs>

      {/* The Submit bar (template E): sticks to the bottom, main button last. */}
      <FormActions>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : editMode ? 'Save changes' : 'Create team'}
        </Button>
      </FormActions>
    </form>
  );
}

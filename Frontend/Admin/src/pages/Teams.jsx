import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  fetchTeams,
  createTeam,
  deleteTeam,
} from '../store/slices/teamSlice';
import { fetchPlayers } from '../store/slices/playersSlice';
import { initSocket } from '../store/socket';
import api from '../services/api';
import TeamForm from '../components/admin/teams/TeamForm';
import ConfirmModal from '../components/ConfirmModal';
import { ORG_TYPES, orgTypeLabel, TEAM_ROLES, teamRoleLabel } from '../../../Shared/orgTypes.js';
import { Icon } from "@shared/ui/icons";
import { Badge, Button, Input, NativeSelect } from "@shared/ui/shadcn";
import { EntityCard, PageHeader, SectionHeader, Segmented, StatGrid, StatTile } from "@shared/ui/patterns";

const CATEGORIES = [
  { key: 'all', label: 'All', icon: 'list' },
  { key: 'School', label: 'School', icon: 'school' },
  { key: 'College', label: 'College', icon: 'graduation' },
  { key: 'University', label: 'University', icon: 'landmark' },
  { key: 'Organization', label: 'Organization', icon: 'building' },
  { key: 'Business', label: 'Business', icon: 'briefcase' },
  { key: 'Industry', label: 'Industry', icon: 'factory' },
  { key: 'Club', label: 'Club', icon: 'bat' },
  { key: 'Corporate', label: 'Corporate', icon: 'building' },
  { key: 'Academy', label: 'Academy', icon: 'star' },
  { key: 'International', label: 'International', icon: 'globe' },
  { key: 'Other', label: 'Other', icon: 'list' },
];

const Teams = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { teams, loading } = useSelector((state) => state.teams);
  const { pagination: playerPagination } = useSelector((state) => state.players);
  const [viewMode, setViewMode] = useState('grid');
  const [showForm, setShowForm] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [orgTypeFilter, setOrgTypeFilter] = useState('all');
  const [teamRoleFilter, setTeamRoleFilter] = useState('all');
  const [organizations, setOrganizations] = useState([]);
  const [expandedOrgs, setExpandedOrgs] = useState({});
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null, variant: 'danger' });

  useEffect(() => {
    dispatch(fetchTeams(orgTypeFilter === 'all' ? undefined : { orgType: orgTypeFilter }));
  }, [dispatch, orgTypeFilter]);

  useEffect(() => {
    dispatch(fetchPlayers());
    fetchOrganizations();
    initSocket();
  }, [dispatch]);

  const fetchOrganizations = async () => {
    try {
      const res = await api.get('/organizations/tree');
      setOrganizations(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  // Terminal A: four search keys — team name, club name, team id, club id.
  const orgIdOf = (team) => String(team.organizationRef?._id || team.organizationRef || '');
  const orgNameOf = (team) => (team.organizationRef?.name || team.organization || '');

  const filteredTeams = teams.filter(team => {
    if (filterCategory !== 'all' && team.category !== filterCategory) return false;
    if (searchTerm) {
      const q = searchTerm.trim().toLowerCase();
      const matches =
        team.name?.toLowerCase().includes(q) ||
        team.shortName?.toLowerCase().includes(q) ||
        team.branchName?.toLowerCase().includes(q) ||
        String(team._id).toLowerCase().includes(q) ||
        orgIdOf(team).toLowerCase().includes(q) ||
        orgNameOf(team).toLowerCase().includes(q);
      if (!matches) return false;
    }
    if (cityFilter && !team.address?.city?.toLowerCase().includes(cityFilter.toLowerCase())) return false;
    if (teamRoleFilter !== 'all' && teamRoleLabel(team.teamRole) !== teamRoleFilter) return false;
    if (orgTypeFilter !== 'all' && orgTypeLabel(team.organizationRef || team) !== orgTypeLabel({ orgType: orgTypeFilter })) return false;
    return true;
  });

  // Counts (Task 5): a single glance at how much real data exists.
  const totalClubs = organizations.length;
  const totalTeams = teams.length;
  const totalPlayers = playerPagination?.totalPlayers ?? teams.reduce((n, t) => n + (t.players?.length || 0), 0);

  const groupedTeams = {};
  CATEGORIES.filter(c => c.key !== 'all').forEach(c => {
    const catTeams = filteredTeams.filter(t => t.category === c.key);
    if (catTeams.length > 0) {
      groupedTeams[c.key] = catTeams;
    }
  });

  const getCategoryIcon = (cat) => {
    const found = CATEGORIES.find(c => c.key === cat);
    return found?.icon || 'list';
  };

  const openCreateForm = () => {
    setShowForm(!showForm);
  };

  const closeForm = () => {
    setShowForm(false);
  };

  const handleCreateTeam = async (data) => {
    const result = await dispatch(createTeam(data));
    if (result.meta.requestStatus === 'fulfilled') {
      closeForm();
      dispatch(fetchTeams());
      fetchOrganizations();
    }
  };

  const handleDelete = (id) => {
    setConfirmModal({ open: true, title: 'Delete Team', message: 'Are you sure you want to delete this team?', confirmLabel: 'Delete', variant: 'danger', onConfirm: async () => { setConfirmModal({ open: false }); await dispatch(deleteTeam(id)); dispatch(fetchTeams()); fetchOrganizations(); } });
  };

  const toggleOrgExpand = (orgId) => {
    setExpandedOrgs(prev => ({ ...prev, [orgId]: !prev[orgId] }));
  };

  return (
    <div className="min-w-0">
      <PageHeader
        className="mb-6"
        title="Manage teams"
        description={`${teams.length} teams in total.`}
        action={
          <Button type="button" variant={showForm ? 'outline' : 'default'} onClick={openCreateForm}>
            <Icon name={showForm ? 'close' : 'plus'} />
            {showForm ? 'Close form' : 'Add team'}
          </Button>
        }
      />

      {/* Create Team Form */}
      {showForm && (
        <div className="bg-card rounded-xl border border-border p-4 sm:p-6 mb-6">
          <h2 className="font-display text-title-card font-semibold text-foreground mb-4">
            Create a team
          </h2>
          <TeamForm
            editMode={false}
            currentTeam={null}
            onSave={handleCreateTeam}
            onCancel={closeForm}
          />
        </div>
      )}

      {/* Counts (Task 5) */}
      <StatGrid label="Totals" className="mb-6 grid-cols-3 lg:grid-cols-3">
        <StatTile label="Clubs" value={totalClubs} />
        <StatTile label="Teams" value={totalTeams} />
        <StatTile label="Players" value={totalPlayers} />
      </StatGrid>

      {/* View switch (neutral), then one slim filter row: native selects, no chip cloud. */}
      <Segmented
        className="mb-4"
        label="View"
        value={viewMode}
        onChange={setViewMode}
        options={[
          { value: 'grid', label: 'Grid' },
          { value: 'org', label: 'By organization' },
        ]}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-[1fr_auto_auto_auto_10rem]">
        <Input
          className="col-span-2 lg:col-span-1"
          type="search"
          aria-label="Search teams"
          placeholder="Team name, club name or ID"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <NativeSelect aria-label="Filter by category" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          {CATEGORIES.map((cat) => (
            <option key={cat.key} value={cat.key}>{cat.key === 'all' ? 'All categories' : cat.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Filter by organization type" value={orgTypeFilter} onChange={(e) => setOrgTypeFilter(e.target.value)}>
          <option value="all">All types</option>
          {ORG_TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Filter by team role" value={teamRoleFilter} onChange={(e) => setTeamRoleFilter(e.target.value)}>
          <option value="all">All roles</option>
          {TEAM_ROLES.map((role) => (
            <option key={role} value={role}>{role}</option>
          ))}
        </NativeSelect>
        <Input
          type="text"
          aria-label="Filter by city"
          placeholder="City"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
        />
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-link" />
        </div>
      )}

      {/* Organization Tree View */}
      {!loading && viewMode === 'org' && (
        <div className="space-y-6">
          {organizations.length === 0 ? (
            <p className="text-muted-foreground text-center py-12">No organizations found. Create teams with organizations to see the tree.</p>
          ) : (
            organizations.map(({ organization, branches, branchCount, totalPlayers }) => (
              <div key={organization._id} className="bg-card rounded-xl border border-border overflow-hidden">
                <button
                  onClick={() => toggleOrgExpand(organization._id)}
                  className="w-full flex items-center justify-between p-6 hover:bg-background transition-colors"
                >
                  <div className="flex items-center gap-4">
                    {organization.logoUrl ? (
                      <img src={organization.logoUrl} alt="" className="w-12 h-12 rounded-xl object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold bg-muted text-foreground">
                        {organization.shortName || organization.name.charAt(0)}
                      </div>
                    )}
                    <div className="text-left">
                      <h3 className="text-xl font-bold text-foreground">{organization.name}</h3>
                      <p className="text-sm text-muted-foreground">{branchCount} branches • {totalPlayers} players</p>
                    </div>
                  </div>
                  <span className="text-2xl text-muted-foreground">{expandedOrgs[organization._id] ? '−' : '+'}</span>
                </button>

                {expandedOrgs[organization._id] && (
                  <div className="border-t border-border divide-y divide-border">
                    {branches.map(branch => (
                      <div key={branch._id} className="flex items-center justify-between p-4 pl-16 hover:bg-background transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-lg"><Icon name={getCategoryIcon(branch.category)} /></span>
                          <div>
                            <Link to={`/admin/teams/${branch._id}`} className="font-bold text-foreground hover:text-link">
                              {branch.name}
                            </Link>
                            <p className="text-sm text-muted-foreground">
                              {branch.branchName}{branch.address?.city ? `, ${branch.address.city}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>{branch.players?.length || 0} players</span>
                          <div className="flex gap-2">
                            <Link
                              to={`/admin/teams/${branch._id}/edit`}
                              className="text-link hover:text-link/80 font-bold"
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => handleDelete(branch._id)}
                              className="text-destructive hover:text-destructive font-bold"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Grid View */}
      {!loading && viewMode === 'grid' && (
        Object.keys(groupedTeams).length === 0 ? (
          <div className="text-center py-20">
            <p className="text-6xl mb-4"><Icon name="bat" /></p>
            <p className="text-xl font-bold text-muted-foreground">No teams found</p>
            <p className="text-muted-foreground text-sm mt-2">Create your first team to get started.</p>
          </div>
        ) : (
          Object.entries(groupedTeams).map(([category, catTeams]) => (
            <section key={category} className="mb-8" aria-labelledby={`teams-${category}`}>
              <SectionHeader id={`teams-${category}`} className="mb-3" title={`${category}s`} count={catTeams.length} />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {catTeams.map(team => {
                  const org = organizations.find(o => o.organization?._id === team.organizationRef);
                  // D2 card: no gradient cover; the team colour is a thin stripe.
                  return (
                    <EntityCard
                      key={team._id}
                      title={team.name}
                      logo={team.logo}
                      colour={team.teamColorPrimary}
                      subtitle={[team.organization, team.address?.city].filter(Boolean).join(' · ')}
                      badge={<Badge variant="outline">{teamRoleLabel(team.teamRole)}</Badge>}
                      meta={[
                        { label: `${team.players?.length || 0} players`, icon: 'users' },
                        team.branchName ? { label: team.branchName, icon: 'branch' } : null,
                        org ? { label: org.organization?.shortName || org.organization?.name, icon: 'building' } : null,
                      ].filter(Boolean)}
                      footer={
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" className="flex-1" onClick={() => navigate(`/admin/teams/${team._id}`)}>
                            View
                          </Button>
                          <Button asChild variant="outline" className="flex-1">
                            <Link to={`/admin/teams/${team._id}/edit`}>Edit</Link>
                          </Button>
                          <Button type="button" variant="outline" className="flex-1 text-destructive" onClick={() => handleDelete(team._id)}>
                            Delete
                          </Button>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            </section>
          ))
        )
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
};

export default Teams;

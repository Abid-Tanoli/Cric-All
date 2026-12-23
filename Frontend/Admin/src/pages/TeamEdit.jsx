import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { updateTeam, fetchTeams } from '../store/slices/teamSlice';
import api from '../services/api';
import TeamForm from '../components/admin/teams/TeamForm';
import { useToast } from '../components/Toast';
import { Button } from '@shared/ui/shadcn';
import { FormPage } from '@shared/ui/patterns';

export default function TeamEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const { showToast } = useToast();

  useEffect(() => {
    const fetchTeam = async () => {
      try {
        const res = await api.get(`/teams/${id}`);
        const data = res.data.data || res.data;
        setTeam(data.team || data);
      } catch (e) {
        setError('Failed to load team');
        console.error(e);
      }
      setLoading(false);
    };
    fetchTeam();
  }, [id]);

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      const result = await dispatch(updateTeam({ id, data: formData }));
      if (result.meta.requestStatus === 'fulfilled') {
        dispatch(fetchTeams());
        navigate(`/admin/teams/${id}`);
      } else {
        showToast(result.payload || 'Failed to update team', 'error');
      }
    } catch (e) {
      showToast('Failed to update team', 'error');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-foreground" />
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <p className="text-destructive font-bold text-xl mb-4">{error || 'Team not found'}</p>
          <Button variant="outline" onClick={() => navigate('/admin/teams')}>
            Back to teams
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <FormPage title={`Edit ${team.name}`} description="Changes show on the team page once you save.">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <TeamForm
          editMode={true}
          currentTeam={team}
          onSave={handleSave}
          onCancel={() => navigate(`/admin/teams/${id}`)}
        />
      </div>
      </FormPage>

      {saving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" role="status" aria-live="polite">
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-6">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-foreground" />
            <span className="font-bold text-foreground">Saving...</span>
          </div>
        </div>
      )}
    </div>
  );
}

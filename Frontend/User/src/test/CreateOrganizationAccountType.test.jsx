import React from 'react';
import { beforeEach, describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CreateOrganization from '../pages/organization/CreateOrganization';
import { api } from '../services/api';

// A person who joined as "Player" (or with Google) used to get a raw 403
// "Only organization admins can create organizations." here. The server now
// lets them found a club and answers with their new account type.

const ORG_ID = '65b100000000000000000011';
let posts = [];

function mockApi({ createReply }) {
  posts = [];
  api.defaults.adapter = async (config) => {
    const url = String(config.url || '');
    const method = String(config.method || 'get').toLowerCase();
    if (url.endsWith('/organizations') && method === 'post') {
      posts.push(JSON.parse(config.data));
      const { status, data } = createReply;
      if (status >= 400) {
        const error = new Error(`Request failed with status code ${status}`);
        error.config = config;
        error.response = { status, data, headers: {}, config };
        throw error;
      }
      return { data, status, statusText: 'Created', headers: {}, config };
    }
    const data = url.includes('/organizations/my') || url.includes('/team-categories') ? [] : {};
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
}

function signIn(user) {
  localStorage.setItem('bq_token', 'test-token');
  localStorage.setItem('bq_user', JSON.stringify(user));
}

const cachedUser = () => JSON.parse(localStorage.getItem('bq_user'));

function submitClub(name = 'Lyari Lions') {
  render(
    <MemoryRouter initialEntries={['/organization/new?orgType=local_club']}>
      <CreateOrganization />
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText('Name *'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Create organization' }));
}

describe('creating a club from a Player or Google account', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lets a player create the club and updates the cached account type', async () => {
    signIn({ _id: '65b1000000000000000000bb', emailVerified: true, accountType: 'player', name: 'Asad' });
    mockApi({
      createReply: {
        status: 201,
        data: {
          organization: { _id: ORG_ID, name: 'Lyari Lions' },
          accountType: 'organization_admin',
          defaultTeam: { _id: '65b100000000000000000012', name: 'Lyari Lions', teamRole: '1st XI' },
          defaultTeamError: '',
        },
      },
    });

    submitClub();

    await waitFor(() => expect(screen.getByText('Organization created')).toBeTruthy());
    expect(posts).toHaveLength(1);
    expect(posts[0].name).toBe('Lyari Lions');
    expect(cachedUser().accountType).toBe('organization_admin');
    expect(cachedUser().name).toBe('Asad');
    expect(screen.queryByText(/Only organization admins/)).toBeNull();
  });

  it('keeps the cached user as it is when the server sends no account type', async () => {
    signIn({ _id: '65b1000000000000000000cc', emailVerified: true, accountType: 'organization_admin' });
    mockApi({
      createReply: {
        status: 201,
        data: { organization: { _id: ORG_ID, name: 'Lyari Lions' }, defaultTeam: null, defaultTeamError: '' },
      },
    });

    submitClub();

    await waitFor(() => expect(screen.getByText('Organization created')).toBeTruthy());
    expect(cachedUser().accountType).toBe('organization_admin');
  });

  it('explains what to do when the email is not verified yet', async () => {
    signIn({ _id: '65b1000000000000000000dd', emailVerified: false, accountType: 'player' });
    mockApi({
      createReply: { status: 403, data: { message: 'Verify your email to continue.', code: 'EMAIL_NOT_VERIFIED' } },
    });

    submitClub();

    expect(await screen.findByText(/Verify your email first, then create your club/)).toBeTruthy();
    expect(cachedUser().accountType).toBe('player');
  });

  it('shows plain words instead of the raw 403 from an older server', async () => {
    signIn({ _id: '65b1000000000000000000ee', emailVerified: true, accountType: 'player' });
    mockApi({
      createReply: {
        status: 403,
        data: { message: 'Only organization admins can create organizations.', code: 'ORG_ADMIN_REQUIRED' },
      },
    });

    submitClub();

    expect(await screen.findByText(/This account cannot create a club yet/)).toBeTruthy();
    expect(screen.queryByText('Only organization admins can create organizations.')).toBeNull();
  });
});

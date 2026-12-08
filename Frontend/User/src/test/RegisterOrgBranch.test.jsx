import React from 'react';
import { beforeEach, describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Register from '../components/Register';
import CreateOrganization from '../pages/organization/CreateOrganization';
import { api } from '../services/api';

// QA, 8 Dec 2026: signing up as a Local club defaulted the category to
// School, the server made a bare copy of the club (typed "other", no team) and
// the app then opened the club form, so every new owner got two clubs with the
// same name. Sign-up now makes the account only and hands the name to the one
// club form.

let registerPosts = [];

function mockApi() {
  registerPosts = [];
  api.defaults.adapter = async (config) => {
    const url = String(config.url || '');
    const method = String(config.method || 'get').toLowerCase();
    if (url.endsWith('/auth/register') && method === 'post') {
      const body = JSON.parse(config.data);
      registerPosts.push(body);
      return {
        data: {
          token: 'test-token',
          user: { _id: '65b1000000000000000000aa', name: body.name, email: body.email, emailVerified: true },
          verificationSent: false,
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    }
    const data = url.includes('/organizations/my') || url.includes('/team-categories') ? [] : {};
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
}

function ClubFormProbe() {
  const location = useLocation();
  return <p data-testid="club-form">{location.pathname}{location.search}</p>;
}

function renderRegister(entry = '/register') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/register" element={<Register embedded />} />
        <Route path="/organization/new" element={<ClubFormProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

function fillAndSubmit({ clubName = 'Lyari Lions' } = {}) {
  fireEvent.change(screen.getByPlaceholderText('Full name'), { target: { value: 'Asad Khan' } });
  fireEvent.change(screen.getByPlaceholderText('your@email.com'), { target: { value: 'asad@example.test' } });
  fireEvent.change(screen.getByPlaceholderText('Password (minimum 8 characters)'), { target: { value: 'password-123' } });
  fireEvent.change(screen.getByLabelText('Organization name'), { target: { value: clubName } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
}

describe('signing up as a club', () => {
  beforeEach(() => {
    localStorage.clear();
    mockApi();
  });

  it('sends a club account with the club category, then opens the club form with the name', async () => {
    renderRegister();
    fireEvent.click(screen.getByRole('button', { name: /^Local club/ }));

    // The card already chose the type: no second category picker that
    // defaults to School.
    expect(screen.queryByLabelText('Organization category')).toBeNull();

    fillAndSubmit();

    await waitFor(() => expect(registerPosts).toHaveLength(1));
    expect(registerPosts[0].accountType).toBe('organization_admin');
    expect(registerPosts[0].organizationCategory).toBe('Club');
    expect(registerPosts[0].organizationName).toBe('Lyari Lions');

    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('club-form').textContent).toBe(
      '/organization/new?orgType=local_club&name=Lyari+Lions'
    );
  });

  it('treats a card preselected from the link the same way', async () => {
    renderRegister('/register?branch=institution');
    fillAndSubmit({ clubName: '  Crescent School  ' });

    await waitFor(() => expect(registerPosts).toHaveLength(1));
    expect(registerPosts[0].accountType).toBe('organization_admin');
    expect(registerPosts[0].organizationCategory).toBe('School');

    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('club-form').textContent).toBe(
      '/organization/new?orgType=school&name=Crescent+School'
    );
  });

  it('opens the club form without a name when none was typed', async () => {
    renderRegister('/register?branch=company');
    fillAndSubmit({ clubName: '' });

    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('club-form').textContent).toBe('/organization/new?orgType=company');
  });
});

describe('the club form after sign-up', () => {
  beforeEach(() => {
    localStorage.clear();
    mockApi();
    localStorage.setItem('bq_token', 'test-token');
    localStorage.setItem(
      'bq_user',
      JSON.stringify({ _id: '65b1000000000000000000aa', emailVerified: true, accountType: 'organization_admin' })
    );
  });

  it('starts with the name typed at sign-up', () => {
    render(
      <MemoryRouter initialEntries={['/organization/new?orgType=local_club&name=Lyari+Lions']}>
        <CreateOrganization />
      </MemoryRouter>
    );
    expect(screen.getByLabelText('Name *').value).toBe('Lyari Lions');
  });
});

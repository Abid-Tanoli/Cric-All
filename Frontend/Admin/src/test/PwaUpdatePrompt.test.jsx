import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import PwaUpdatePrompt from '@shared/pwa/PwaUpdatePrompt';
import { __resetPwaUpdateForTests } from '@shared/pwa/updateFlow';

describe('Admin PWA update prompt', () => {
  afterEach(() => __resetPwaUpdateForTests());

  it('is hidden until a new version is waiting', () => {
    render(<PwaUpdatePrompt />);
    expect(screen.queryByText(/A new version is ready/i)).toBeNull();
  });

  it('shows Update and Later once a new version is waiting', () => {
    render(<PwaUpdatePrompt />);
    act(() => __resetPwaUpdateForTests({ waiting: true }));
    expect(screen.getByText(/A new version is ready/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^update$/i })).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: /later/i }).click());
    expect(screen.queryByText(/A new version is ready/i)).toBeNull();
  });
});

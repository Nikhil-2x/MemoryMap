import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { failure, renderApp, signedOut, stubApi, user } from './helpers';

describe('signing in and registering', () => {
  it('explains invalid registration details without calling the server', async () => {
    const fetchStub = stubApi({ 'GET /auth/me': signedOut });
    renderApp('/register');
    await userEvent.type(await screen.findByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('shows the reason when the server refuses a sign-in', async () => {
    stubApi({
      'GET /auth/me': signedOut,
      'POST /auth/login': () =>
        failure(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect'),
    });
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or password is incorrect',
    );
  });

  it('returns to the page that asked for a session', async () => {
    stubApi({ 'GET /auth/me': signedOut, 'POST /auth/login': () => ({ user }) });
    renderApp('/settings');
    await userEvent.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('goes to sign-in when the session expires during use', async () => {
    stubApi({ 'GET /photos': signedOut });
    renderApp('/photos');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument(),
    );
  });
});

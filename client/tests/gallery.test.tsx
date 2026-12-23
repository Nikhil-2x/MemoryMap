import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { failure, photo, photoPage, renderApp, stubApi } from './helpers';

describe('gallery', () => {
  it('sends the chosen filters to the server and can clear them', async () => {
    const queries: string[] = [];
    stubApi({
      'GET /photos': (url) => {
        queries.push(url.search);
        return photoPage(url.searchParams.get('located') === 'no' ? [] : [photo()]);
      },
    });
    renderApp('/photos');
    expect(await screen.findByRole('button', { name: /beach\.jpg/ })).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'goa');
    await waitFor(() => expect(queries.at(-1)).toBe('?q=goa'));

    await userEvent.selectOptions(screen.getByLabelText('Location'), 'no');
    expect(await screen.findByText('No photographs match these filters')).toBeInTheDocument();
    expect(queries.at(-1)).toBe('?q=goa&located=no');

    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement,
    );
    expect(await screen.findByRole('button', { name: /beach\.jpg/ })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('invites a new user to add photographs', async () => {
    stubApi({});
    renderApp('/photos');
    expect(await screen.findByText('Your collection is empty')).toBeInTheDocument();
  });

  it('shows a server error and recovers on retry', async () => {
    let broken = true;
    stubApi({
      'GET /photos': () =>
        broken ? failure(400, 'VALIDATION_ERROR', 'Invalid filter') : photoPage([photo()]),
    });
    renderApp('/photos');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid filter');
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /beach\.jpg/ })).toBeInTheDocument();
  });

  it('marks missing details in words, not only with icons', async () => {
    stubApi({
      'GET /photos': () =>
        photoPage([
          photo({
            capturedLocalDate: null,
            dateSource: 'missing',
            coordinates: null,
            locationSource: 'missing',
          }),
        ]),
    });
    renderApp('/photos');
    const item = await screen.findByRole('button', { name: /beach\.jpg/ });
    expect(within(item).getByText('No date')).toBeInTheDocument();
    expect(within(item).getByText('No location')).toBeInTheDocument();
  });
});

describe('needs review', () => {
  it('names what each photograph is missing', async () => {
    stubApi({
      'GET /photos': (url) => {
        expect(url.searchParams.get('review')).toBe('any');
        return photoPage([
          photo({
            id: 'a',
            originalFilename: 'undated.jpg',
            capturedLocalDate: null,
            dateSource: 'missing',
          }),
          photo({
            id: 'b',
            originalFilename: 'nowhere.jpg',
            coordinates: null,
            locationSource: 'missing',
          }),
        ]);
      },
    });
    renderApp('/review');
    const [undated, nowhere] = await Promise.all(
      ['undated.jpg', 'nowhere.jpg'].map(async (name) =>
        (await screen.findByText(name)).closest('li'),
      ),
    );
    expect(undated).toHaveTextContent('Missing date');
    expect(undated).not.toHaveTextContent('Missing location');
    expect(nowhere).toHaveTextContent('Missing location');
  });

  it('says when there is nothing left to do', async () => {
    stubApi({});
    renderApp('/review');
    expect(await screen.findByText('Nothing to review')).toBeInTheDocument();
  });
});

describe('analytics', () => {
  it('has an empty state for a new account', async () => {
    stubApi({});
    renderApp('/analytics');
    expect(await screen.findByText('Nothing to count yet')).toBeInTheDocument();
  });
});

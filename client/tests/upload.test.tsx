import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as uploadQueue from '../src/features/photos/uploadQueue';
import { ApiError } from '../src/services/api';
import { photo, renderApp, stubApi } from './helpers';

vi.mock('../src/features/photos/uploadQueue', async (importOriginal) => ({
  ...(await importOriginal<typeof uploadQueue>()),
  sendPhoto: vi.fn(),
}));
const sendPhoto = vi.mocked(uploadQueue.sendPhoto);

const image = (name: string, type = 'image/jpeg') => new File(['bytes'], name, { type });

async function openWith(files: File[]) {
  stubApi({});
  renderApp('/settings');
  await userEvent.click(
    (await screen.findAllByRole('button', { name: 'Add photographs' }))[0] as HTMLElement,
  );
  // fireEvent, because userEvent applies the accept filter that a drop would bypass.
  fireEvent.change(screen.getByLabelText('Choose photographs'), { target: { files } });
}

describe('uploader', () => {
  beforeEach(() => {
    sendPhoto.mockReset();
  });

  it('refuses unsupported files, removes files and limits the batch', async () => {
    await openWith([image('notes.pdf', 'application/pdf'), image('one.jpg')]);
    expect(await screen.findByText('Not a JPEG, PNG or WebP image')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload 1 photograph' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Remove one.jpg' }));
    expect(screen.queryByText('one.jpg')).not.toBeInTheDocument();

    const many = Array.from({ length: 12 }, (_, index) => image(`p${index}.jpg`));
    fireEvent.change(screen.getByLabelText('Choose photographs'), { target: { files: many } });
    expect(await screen.findByText(/3 files left out/)).toBeInTheDocument();
  });

  it('reports each result separately and retries only the failure', async () => {
    let attempts = 0;
    sendPhoto.mockImplementation((file) => {
      if (file.name === 'copy.jpg') {
        return Promise.reject(
          new ApiError(409, 'DUPLICATE_PHOTO', 'This exact file is already in your collection'),
        );
      }
      if (file.name === 'flaky.jpg' && attempts++ === 0) {
        return Promise.reject(new ApiError(0, 'NETWORK_ERROR', 'Connection lost'));
      }
      return Promise.resolve({
        photo: photo({ coordinates: null, locationSource: 'missing' }),
        gpsDiscarded: false,
      });
    });
    await openWith([image('good.jpg'), image('copy.jpg'), image('flaky.jpg')]);
    await userEvent.click(screen.getByRole('button', { name: 'Upload 3 photographs' }));

    expect(await screen.findByText('Added, with no location')).toBeInTheDocument();
    expect(
      await screen.findByText('This exact file is already in your collection'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Connection lost')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Retry 1 photograph' }));
    await waitFor(() => expect(screen.getAllByText('Added, with no location')).toHaveLength(2));
    expect(sendPhoto).toHaveBeenCalledTimes(4);
  });

  it('passes on the choice to discard GPS', async () => {
    sendPhoto.mockResolvedValue({
      photo: photo({ coordinates: null, locationSource: 'missing' }),
      gpsDiscarded: true,
    });
    await openWith([image('private.jpg')]);
    await userEvent.click(screen.getByRole('checkbox', { name: /Keep the location/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Upload 1 photograph' }));
    expect(await screen.findByText('Added. Its location was removed')).toBeInTheDocument();
    expect(sendPhoto.mock.calls[0]?.[1]).toBe(false);
  });
});

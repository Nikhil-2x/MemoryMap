import type { AnalyticsDto, PhotoDto, UserDto } from '@memorymap/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { App } from '../src/App';
import { ToastProvider } from '../src/components/common/ToastProvider';
import { createQueryClient } from '../src/services/queryClient';

export const user: UserDto = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  retainGps: true,
  isDemo: false,
  createdAt: '2025-01-01T00:00:00.000Z',
};

export const photo = (changes: Partial<PhotoDto> = {}): PhotoDto => ({
  id: 'p1',
  title: '',
  notes: '',
  originalFilename: 'beach.jpg',
  mimeType: 'image/jpeg',
  originalSize: 2048,
  width: 800,
  height: 600,
  capturedLocalDate: '2025-12-10',
  capturedLocalTime: '14:30:00',
  captureTimezoneOffset: '+05:30',
  capturedAtUtc: '2025-12-10T09:00:00.000Z',
  dateSource: 'exif',
  coordinates: { latitude: 15.3, longitude: 74.1 },
  locationLabel: 'Goa',
  locationSource: 'exif',
  cameraMake: null,
  cameraModel: null,
  isFavourite: false,
  memories: [],
  uploadedAt: '2025-12-20T10:00:00.000Z',
  ...changes,
});

const emptyOverview: AnalyticsDto = {
  totals: {
    photos: 0,
    located: 0,
    unlocated: 0,
    undated: 0,
    needsReview: 0,
    favourites: 0,
    memories: 0,
  },
  firstDate: null,
  lastDate: null,
  byMonth: [],
  topLabels: [],
};

export const photoPage = (photos: PhotoDto[]) => ({
  photos,
  pagination: { page: 1, limit: 24, total: photos.length, pages: photos.length ? 1 : 0 },
});

export const failure = (status: number, code: string, message: string) => ({
  status,
  body: { success: false, error: { code, message } },
});

type Reply = { status: number; body: unknown };
type Handler = (url: URL, init: RequestInit | undefined) => unknown;

const isReply = (value: unknown): value is Reply =>
  typeof value === 'object' && value !== null && 'status' in value && 'body' in value;

/** Stands in for the network only. Keys look like "GET /photos". */
export function stubApi(handlers: Record<string, Handler>) {
  const defaults: Record<string, Handler> = {
    'GET /auth/me': () => ({ user }),
    'GET /analytics/overview': () => emptyOverview,
    'GET /photos': () => photoPage([]),
    'GET /memories': () => ({
      memories: [],
      pagination: { page: 1, limit: 100, total: 0, pages: 0 },
    }),
    'GET /memories/suggestions': () => ({ suggestions: [], ungroupedCount: 0, thresholds: {} }),
  };
  const all = { ...defaults, ...handlers };
  const fetchStub = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost');
    const handler = all[`${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`];
    if (!handler) return Promise.reject(new Error(`Unexpected request: ${url.pathname}`));
    const result = handler(url, init);
    const reply = isReply(result) ? result : { status: 200, body: { success: true, data: result } };
    return Promise.resolve(new Response(JSON.stringify(reply.body), { status: reply.status }));
  });
  vi.stubGlobal('fetch', fetchStub);
  return fetchStub;
}

export const signedOut = () => failure(401, 'UNAUTHENTICATED', 'Sign in to continue');

export const renderApp = (path: string) =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

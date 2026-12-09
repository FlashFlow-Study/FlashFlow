import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFilter = vi.fn();
const mockCreate = vi.fn();
const mockMe = vi.fn();
const mockFpCreate = vi.fn();

vi.mock('npm:@base44/sdk@0.8.52', () => ({
  createClientFromRequest: () => ({
    auth: { me: mockMe },
    asServiceRole: {
      entities: {
        DeviceFingerprint: { filter: mockFilter, create: mockFpCreate },
        Ban: { filter: mockFilter, create: mockCreate }
      }
    }
  })
}));

const makeReq = (fingerprint: string) =>
  new Request('http://localhost', { method: 'POST', body: JSON.stringify({ fingerprint_hash: fingerprint }) });

let entry: typeof import('./entry').default;

beforeEach(async () => {
  vi.resetModules();
  mockFilter.mockReset();
  mockCreate.mockReset();
  mockFpCreate.mockReset();
  mockMe.mockReset();
  entry = (await import('./entry')).default;
});

describe('checkFingerprint', () => {
  it('returns 401 when not authenticated', async () => {
    mockMe.mockResolvedValue(null);
    const res = await entry(makeReq('abc'));
    expect(res.status).toBe(401);
  });

  it('returns 400 when fingerprint_hash is missing', async () => {
    mockMe.mockResolvedValue({ id: 'u1', email: 'a@b.com', full_name: 'A' });
    const res = await entry(new Request('http://localhost', { method: 'POST' }));
    expect(res.status).toBe(400);
  });

  it('creates a ban when fingerprint is terminated and no existing ban', async () => {
    mockMe.mockResolvedValue({ id: 'u1', email: 'a@b.com', full_name: 'A' });
    mockFilter
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'fp1' }])
      .mockResolvedValueOnce([]);
    mockCreate.mockResolvedValue({ id: 'ban1' });

    const res = await entry(makeReq('bad-fp'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ banned: true });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('does not create a duplicate ban when one already exists', async () => {
    mockMe.mockResolvedValue({ id: 'u1', email: 'a@b.com', full_name: 'A' });
    mockFilter
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'fp1' }])
      .mockResolvedValueOnce([{ id: 'ban1' }]);

    const res = await entry(makeReq('bad-fp'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ banned: true });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('returns banned false when fingerprint is clean', async () => {
    mockMe.mockResolvedValue({ id: 'u1', email: 'a@b.com', full_name: 'A' });
    mockFilter
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const res = await entry(makeReq('clean-fp'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ banned: false });
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const lead = { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() };
const user = { findMany: vi.fn() };
const notification = { createMany: vi.fn() };
vi.mock('@/lib/prisma', () => ({ default: { lead, user, notification } }));

const send = async (body: unknown) => {
  const { POST } = await import('./route');
  const res = await POST(new Request('http://localhost/api/enquiries', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};

const valid = { name: 'Ravi Kumar', phone: '98765 43210', role: 'Parent', studentClass: 'Class 12', exam: 'NDA', wants: 'Fees and timings' };

describe('POST /api/enquiries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lead.findFirst.mockResolvedValue(null);
    lead.create.mockImplementation(async ({ data }) => ({ id: 'lead-1', ...data }));
    user.findMany.mockResolvedValue([{ id: 'admin-1' }]);
    notification.createMany.mockResolvedValue({ count: 1 });
  });

  it('saves the enquiry as a new website lead and tells the admins', async () => {
    const { status, json } = await send(valid);

    expect(status).toBe(201);
    expect(json.ok).toBe(true);
    expect(lead.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      name: 'Ravi Kumar', phone: '9876543210', source: 'Website enquiry', status: 'NEW', courseInterest: 'Class 12 · NDA',
    }) });
    expect(user.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { role: 'ADMIN', mobileNumber: { notIn: expect.arrayContaining(['9990000001']) } },
    }));
    expect(notification.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      userId: 'admin-1', title: 'New enquiry from the website', message: expect.stringContaining('Ravi Kumar (9876543210, a parent) asked about fees and timings, Class 12 · NDA'),
    })] });
  });

  it('adds a repeat from the same number within a day to the first lead instead of saving another', async () => {
    lead.findFirst.mockResolvedValue({ id: 'lead-0', notes: 'Asked about: Joining a batch.' });

    const { status } = await send({ ...valid, message: 'Any seats left?' });

    expect(status).toBe(200);
    expect(lead.create).not.toHaveBeenCalled();
    expect(notification.createMany).not.toHaveBeenCalled();
    expect(lead.update).toHaveBeenCalledWith({ where: { id: 'lead-0' }, data: { notes: expect.stringMatching(/^Asked about: Joining a batch\.\n\nSent again on .+:\nAsked about: Fees and timings\.\nSent by a parent\.\nMessage: Any seats left\?$/) } });
    expect(lead.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ phone: '9876543210', source: 'Website enquiry' }) }));
  });

  it('answers a bot that filled the hidden field as if saved, and saves nothing', async () => {
    const { status } = await send({ ...valid, website: 'http://spam.example' });
    expect(status).toBe(201);
    expect(lead.create).not.toHaveBeenCalled();
    expect(lead.findFirst).not.toHaveBeenCalled();
  });

  it('names the fields to fix when the form is not valid', async () => {
    const { status, json } = await send({ name: 'R', phone: '12' });
    expect(status).toBe(400);
    expect(Object.keys(json.fields)).toEqual(expect.arrayContaining(['name', 'phone']));
    expect(lead.create).not.toHaveBeenCalled();
  });

  it('refuses a body that is not JSON', async () => {
    expect((await send('name=Ravi')).status).toBe(400);
  });

  it('still saves the lead when the admin notification fails', async () => {
    notification.createMany.mockRejectedValue(new Error('db busy'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await send(valid)).status).toBe(201);
    expect(lead.create).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('asks the visitor to call or WhatsApp when the lead cannot be saved', async () => {
    lead.create.mockRejectedValue(new Error('db down'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { status, json } = await send(valid);
    expect(status).toBe(500);
    expect(json.error).toMatch(/call or WhatsApp/);
    errors.mockRestore();
  });
});

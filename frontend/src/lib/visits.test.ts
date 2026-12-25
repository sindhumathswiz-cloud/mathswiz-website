import { describe, expect, it } from 'vitest';
import { deviceFrom, fillDays, isBot, isTrackedPath, referrerHost } from './visits';

describe('visits', () => {
  it('counts public pages only', () => {
    expect(['/', '/exams', '/pricing', '/login'].every(isTrackedPath)).toBe(true);
    expect(['/admin', '/student/dashboard', '/teacher/x', '/parent/dashboard', '/api/visits', 'exams'].some(isTrackedPath)).toBe(false);
    expect(isTrackedPath('/administration-fees')).toBe(true);
  });

  it('reads the device and leaves out bots', () => {
    expect(deviceFrom('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148')).toBe('mobile');
    expect(deviceFrom('Mozilla/5.0 (Linux; Android 14; SM-S918B) Mobile Safari/537.36')).toBe('mobile');
    expect(deviceFrom('Mozilla/5.0 (Linux; Android 13; SM-X710) Safari/537.36')).toBe('tablet');
    expect(deviceFrom('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0')).toBe('desktop');
    expect(isBot('Googlebot/2.1')).toBe(true);
    expect(isBot('WhatsApp/2.23')).toBe(true);
    expect(isBot('')).toBe(true);
    expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0')).toBe(false);
  });

  it('keeps only an outside website as the referrer', () => {
    expect(referrerHost('https://www.google.com/search?q=maths', 'www.sindhusmathswizclasses.com')).toBe('google.com');
    expect(referrerHost('https://www.sindhusmathswizclasses.com/pricing', 'www.sindhusmathswizclasses.com')).toBeNull();
    expect(referrerHost('http://localhost:3200/', 'localhost:3200')).toBeNull();
    expect(referrerHost('', 'x.com')).toBeNull();
  });

  it('fills the days nobody visited with zeros, oldest first, in Indian dates', () => {
    const today = new Date('2026-12-23T20:00:00Z'); // 24 Dec in India
    expect(fillDays([{ day: '2026-12-23', views: 5, visitors: 2 }], 3, today)).toEqual([
      { day: '2026-12-22', views: 0, visitors: 0 },
      { day: '2026-12-23', views: 5, visitors: 2 },
      { day: '2026-12-24', views: 0, visitors: 0 },
    ]);
  });
});

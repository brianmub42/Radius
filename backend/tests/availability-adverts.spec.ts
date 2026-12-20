import { describe, it, beforeEach, afterEach } from 'node:test';
import * as assert from 'node:assert';
import { db } from '../src/db/in-memory-db.ts';
import { seedDemoData } from '../src/db/demo-seed.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { geoCache } from '../src/modules/cache/geo-cache.service.ts';
import { RadiusApp } from '../src/app.ts';

describe('Provider Availability, Keyword Search & Small Adverts API', () => {
  let app: RadiusApp;
  let baseUrl: string;

  beforeEach(async () => {
    db.reset();
    geoCache.clear();
    seedDemoData();
    app = new RadiusApp();
    await new Promise<void>((resolve) => {
      app.server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = app.server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  });

  it('finds nearest available welder via keyword & nearest sort', async () => {
    const res = await fetch(
      `${baseUrl}/api/v1/providers/search?lat=37.7749&lng=-122.4194&radiusKm=20&q=welder&availableNow=true&sort=nearest`
    );
    assert.strictEqual(res.status, 200);
    const data = (await res.json()) as any;
    assert.ok(data.results.length >= 1, 'Expected at least 1 available welder');
    assert.strictEqual(data.results[0].provider.categories[0], 'welding');
    assert.strictEqual(data.results[0].provider.availabilityStatus, 'AVAILABLE_NOW');
  });

  it('allows PROVIDER to update live availability and blocks REQUESTER', async () => {
    const custLogin = AuthService.loginWithPassword({
      email: 'customer@radius.local',
      password: 'Radius2026!',
    });
    const forbiddenRes = await fetch(`${baseUrl}/api/v1/providers/availability`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custLogin.accessToken}`,
      },
      body: JSON.stringify({ availabilityStatus: 'BUSY' }),
    });
    assert.strictEqual(forbiddenRes.status, 403);

    const proLogin = AuthService.loginWithPassword({
      email: 'pro@radius.local',
      password: 'Radius2026!',
    });
    const okRes = await fetch(`${baseUrl}/api/v1/providers/availability`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proLogin.accessToken}`,
      },
      body: JSON.stringify({
        availabilityStatus: 'BUSY',
        nextAvailableSlot: 'Today 5:00 PM',
      }),
    });
    assert.strictEqual(okRes.status, 200);
    const updated = (await okRes.json()) as any;
    assert.strictEqual(updated.profile.availabilityStatus, 'BUSY');
    assert.strictEqual(updated.profile.nextAvailableSlot, 'Today 5:00 PM');
  });

  it('lists seeded small adverts and creates a new compact advert', async () => {
    const listRes = await fetch(`${baseUrl}/api/v1/adverts`);
    assert.strictEqual(listRes.status, 200);
    const listData = (await listRes.json()) as any;
    assert.ok(listData.adverts.length >= 3, 'Expected seeded local adverts');

    const proLogin = AuthService.loginWithPassword({
      email: 'pro@radius.local',
      password: 'Radius2026!',
    });
    const createRes = await fetch(`${baseUrl}/api/v1/adverts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proLogin.accessToken}`,
      },
      body: JSON.stringify({
        businessName: 'SparkPro Welding',
        headline: '10% Off Gate & Fence Repairs This Week',
        tagline: 'Mobile welder at your doorstep in 20 minutes.',
        contactOrLink: 'SPARK10',
      }),
    });
    assert.strictEqual(createRes.status, 201);
    const created = (await createRes.json()) as any;
    assert.strictEqual(created.advert.businessName, 'SparkPro Welding');
    assert.ok(created.advert.headline.length <= 48);
  });
});

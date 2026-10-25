import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createRequire } from 'node:module';

// Load the real application modules through Vite without requiring a live database.
test('F4 session lifecycle and role protection', async (t) => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  try {
    const axios = createRequire(import.meta.url)('axios');
    const originalAdapter = axios.defaults.adapter;
    let lastAuthorization;
    axios.defaults.adapter = async config => {
      lastAuthorization = config.headers.get('Authorization');
      return { data: 'Test org', status: 200, statusText: 'OK', headers: {}, config };
    };
    const { createPinia } = await server.ssrLoadModule('pinia');
    const { useLoggedInUserStore } = await server.ssrLoadModule('/src/store/loggedInUser.js');
    const { getOrgName } = await server.ssrLoadModule('/src/api/api.js');
    axios.defaults.adapter = originalAdapter;
    const { protectRoute } = await server.ssrLoadModule('/src/router/protectRoute.js');
    const store = useLoggedInUserStore(createPinia());
    const jwt = claims => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.signature';
    for (const role of ['viewer', 'editor']) {
      await t.test('restores ' + role + ' after refresh', () => {
        storage.set('authToken', jwt({ role, name: 'Test user', exp: Date.now() / 1000 + 300 }));
        assert.equal(store.restoreSession(), true);
        assert.equal(store.role, role);
        assert.equal(store.name, 'Test user');
        assert.equal(store.isLoggedIn, true);
      });
    }
    for (const token of [null, 'broken', jwt({ role: 'editor', exp: 1 }), jwt({ role: 'editor' }), jwt({ role: 'unknown', exp: Date.now() / 1000 + 300 })]) {
      await t.test('rejects missing, malformed, expired or invalid claims: ' + token, () => {
        if (token === null) storage.clear(); else storage.set('authToken', token);
        assert.equal(store.restoreSession(), false);
        assert.equal(store.isLoggedIn, false);
        assert.equal(store.role, '');
        assert.equal(storage.has('authToken'), false);
      });
    }
    await t.test('restored requests carry auth and cleanup removes the header', async () => {
      const token = jwt({ role: 'editor', exp: Date.now() / 1000 + 300 });
      storage.set('authToken', token);
      store.restoreSession();
      await getOrgName();
      assert.equal(lastAuthorization, 'Bearer ' + token);
      store.clearSession();
      await getOrgName();
      assert.equal(lastAuthorization, undefined);
    });
    await t.test('logout cleanup clears saved token and Pinia state', () => {
      storage.set('authToken', jwt({ role: 'editor', exp: Date.now() / 1000 + 300 }));
      store.restoreSession();
      store.clearSession();
      assert.equal(storage.has('authToken'), false);
      assert.equal(store.isLoggedIn, false);
      assert.equal(store.name, '');
    });
    await t.test('guests redirect to login, viewers home, editors proceed', () => {
      const to = { meta: { requiresAuth: true, requiresEditor: true }, fullPath: '/clientform' };
      assert.deepEqual(protectRoute(to, { isLoggedIn: false }), { path: '/login', query: { redirect: '/clientform' } });
      assert.deepEqual(protectRoute(to, { isLoggedIn: true, role: 'viewer' }), { path: '/' });
      assert.equal(protectRoute(to, { isLoggedIn: true, role: 'editor' }), undefined);
      assert.equal(protectRoute({ meta: { requiresAuth: true } }, { isLoggedIn: true, role: 'viewer' }), undefined);
    });
  } finally {
    await server.close();
    delete globalThis.localStorage;
  }
});

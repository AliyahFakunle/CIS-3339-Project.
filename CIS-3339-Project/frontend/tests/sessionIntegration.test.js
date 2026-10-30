import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import router from '../src/router'
import { useLoggedInUserStore } from '../src/store/loggedInUser'
import * as api from '../src/api/api'

const runtime = vi.hoisted(() => ({ app: null }))

// Keep the real bootstrap, Pinia store, API client and session restoration.
// A small application shell and memory history isolate them from unrelated pages.
vi.mock('../src/App.vue', () => ({ default: { render: () => null } }))
vi.mock('../src/router', async () => {
  const { createRouter, createMemoryHistory } = await import('vue-router')
  return {
    default: createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/login', '/findclient'].map((path) => ({ path, component: { render: () => null } }))
    })
  }
})
vi.mock('vue', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    createApp(...args) {
      runtime.app = actual.createApp(...args)
      return runtime.app
    }
  }
})
vi.mock('vue-toastification', () => ({
  default: { install() {} },
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() })
}))

function jwt(name, role = 'editor') {
  const claims = { name, role, exp: Math.floor(Date.now() / 1000) + 300 }
  const payload = btoa(JSON.stringify(claims)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`
}

const restoredToken = jwt('Restored user', 'viewer')
const originalAdapter = api.apiClient.defaults.adapter
let store
let originalBody

beforeAll(async () => {
  originalBody = document.body.innerHTML
  document.body.innerHTML = '<div id="app"></div>'
  localStorage.setItem('authToken', restoredToken)
  await import('../src/main.js')
  await router.isReady()
  store = useLoggedInUserStore()
})

afterEach(() => {
  api.apiClient.defaults.adapter = originalAdapter
  vi.restoreAllMocks()
})

afterAll(() => {
  store?.clearSession()
  api.configureUnauthorizedHandler(null)
  runtime.app?.unmount()
  document.body.innerHTML = originalBody
  localStorage.clear()
})

describe('F2 and F4 bootstrap integration', () => {
  it('restores the saved session, then clears actual store/token/header and redirects after 401', async () => {
    expect(store.$state).toEqual({ name: 'Restored user', role: 'viewer', isLoggedIn: true })
    expect(api.apiClient.defaults.headers.common.Authorization).toBe(`Bearer ${restoredToken}`)
    await router.push('/findclient')

    api.apiClient.defaults.adapter = async (config) => {
      expect(config.headers.get('Authorization')).toBe(`Bearer ${restoredToken}`)
      throw {
        config,
        response: { status: 401, data: { message: 'Session expired' }, config, headers: {} }
      }
    }
    await expect(api.getClients()).rejects.toMatchObject({ message: 'Session expired', status: 401 })
    expect(localStorage.getItem('authToken')).toBeNull()
    expect(api.apiClient.defaults.headers.common.Authorization).toBeUndefined()
    expect(store.$state).toEqual({ name: '', role: '', isLoggedIn: false })
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('keeps the actual newer Pinia session when a previous request returns a delayed 401', async () => {
    const oldToken = jwt('Previous user', 'viewer')
    localStorage.setItem('authToken', oldToken)
    expect(store.restoreSession()).toBe(true)
    await router.push('/findclient')

    let rejectOldRequest
    let oldConfig
    api.apiClient.defaults.adapter = (config) => {
      oldConfig = config
      return new Promise((_resolve, reject) => { rejectOldRequest = reject })
    }
    const oldRequest = api.getClients()
    expect(oldConfig.headers.get('Authorization')).toBe(`Bearer ${oldToken}`)

    const newToken = jwt('New user')
    api.apiClient.defaults.adapter = async (config) => ({
      data: { token: newToken }, status: 200, statusText: 'OK', headers: {}, config
    })
    await api.loginUser('new-user', 'test-password')
    expect(store.restoreSession()).toBe(true)
    const replace = vi.spyOn(router, 'replace')
    const rejection = expect(oldRequest).rejects.toMatchObject({ message: 'Previous session expired', status: 401 })
    rejectOldRequest({
      config: oldConfig,
      response: { status: 401, data: { message: 'Previous session expired' }, config: oldConfig, headers: {} }
    })
    await rejection

    expect(localStorage.getItem('authToken')).toBe(newToken)
    expect(api.apiClient.defaults.headers.common.Authorization).toBe(`Bearer ${newToken}`)
    expect(store.$state).toEqual({ name: 'New user', role: 'editor', isLoggedIn: true })
    expect(router.currentRoute.value.path).toBe('/findclient')
    expect(replace).not.toHaveBeenCalled()
  })
})

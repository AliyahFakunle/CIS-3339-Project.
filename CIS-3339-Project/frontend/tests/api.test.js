import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../src/api/api'

let originalAdapter

function respondWith(data, inspect = () => {}) {
  api.apiClient.defaults.adapter = async (config) => {
    inspect(config)
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
}

function rejectWith(status, data) {
  api.apiClient.defaults.adapter = async (config) => {
    throw {
      message: `Request failed with status code ${status}`,
      config,
      response: { status, data, config, headers: {} }
    }
  }
}

beforeEach(() => {
  originalAdapter = api.apiClient.defaults.adapter
  localStorage.clear()
  api.logoutUser()
  api.configureUnauthorizedHandler(vi.fn())
})

afterEach(() => {
  api.apiClient.defaults.adapter = originalAdapter
  api.configureUnauthorizedHandler(vi.fn())
  api.logoutUser()
  localStorage.clear()
})

describe('centralized API errors', () => {
  it('reports backend unavailability without reading an absent response', async () => {
    api.apiClient.defaults.adapter = async () => { throw new Error('Network Error') }
    await expect(api.getClients()).rejects.toThrow('Unable to reach the server')
    await expect(api.getServices()).rejects.toThrow('Unable to reach the server')
    await expect(api.loginUser('test-user', 'test-password')).rejects.toThrow('Unable to reach the server')
  })

  it.each([
    [{ message: 'Client not found' }, 'Client not found'],
    [{ error: 'Registration is closed' }, 'Registration is closed'],
    [{ errors: [{ msg: 'Phone number is required' }] }, 'Phone number is required'],
    [{ errors: [{ message: 'Name is required' }] }, 'Name is required'],
    ['Service not found', 'Service not found'],
    [{ message: '{"errors":[{"msg":"Invalid phone number"}]}' }, 'Invalid phone number'],
    ['{"message":"Invalid event date"}', 'Invalid event date']
  ])('extracts a readable server message from %j', async (body, expected) => {
    rejectWith(400, body)
    await expect(api.getClients()).rejects.toMatchObject({ message: expected, status: 400 })
  })

  it.each([null, {}, { errors: [] }, { message: { arbitrary: true } }])(
    'uses a readable fallback instead of serializing an unknown error payload %j',
    async (body) => {
      rejectWith(500, body)
      try {
        await api.getServices()
        expect.unreachable('The request should reject')
      } catch (error) {
        expect(error).toBeInstanceOf(Error)
        expect(error.message.length).toBeGreaterThan(0)
        expect(error.message).not.toMatch(/\[object Object\]|undefined|null/)
        expect(error.status).toBe(500)
      }
    }
  )

  it('preserves server validation text through mutation helpers', async () => {
    rejectWith(400, { message: 'Client is signed up for events and cannot be deleted' })
    await expect(api.deleteClientbyId('client-1')).rejects.toThrow('Client is signed up for events and cannot be deleted')
    await expect(api.createClient({})).rejects.toBeInstanceOf(Error)
    await expect(api.updateService('service-1', {})).rejects.toBeInstanceOf(Error)
  })

  it('clears the stored token and Authorization before the 401 session handler runs', async () => {
    respondWith({ token: 'example-jwt' })
    await api.loginUser('test-user', 'test-password')
    expect(localStorage.getItem('authToken')).toBe('example-jwt')
    expect(api.apiClient.defaults.headers.common.Authorization).toBe('Bearer example-jwt')

    const unauthorized = vi.fn(() => {
      expect(localStorage.getItem('authToken')).toBeNull()
      expect(api.apiClient.defaults.headers.common.Authorization).toBeUndefined()
    })
    api.configureUnauthorizedHandler(unauthorized)
    rejectWith(401, { message: 'Session expired' })
    await expect(api.getEvents()).rejects.toMatchObject({ message: 'Session expired', status: 401 })
    expect(unauthorized).toHaveBeenCalledTimes(1)
  })

  it('keeps a valid session after a non-authentication error', async () => {
    respondWith({ token: 'example-jwt' })
    await api.loginUser('test-user', 'test-password')
    const unauthorized = vi.fn()
    api.configureUnauthorizedHandler(unauthorized)
    rejectWith(403, { message: 'Editor access required' })
    await expect(api.createService({})).rejects.toThrow('Editor access required')
    expect(localStorage.getItem('authToken')).toBe('example-jwt')
    expect(api.apiClient.defaults.headers.common.Authorization).toBe('Bearer example-jwt')
    expect(unauthorized).not.toHaveBeenCalled()
  })

  it.each([
    ['an old-token request', 'old-jwt'],
    ['an unauthenticated request', null]
  ])('keeps a newer login when %s returns a delayed 401', async (_description, previousToken) => {
    if (previousToken) {
      respondWith({ token: previousToken })
      await api.loginUser('previous-user', 'test-password')
    }

    let rejectOldRequest
    let oldConfig
    api.apiClient.defaults.adapter = (config) => {
      oldConfig = config
      return new Promise((_resolve, reject) => { rejectOldRequest = reject })
    }
    const oldRequest = api.getEvents()
    expect(oldConfig.headers.get('Authorization')).toBe(previousToken ? `Bearer ${previousToken}` : undefined)

    respondWith({ token: 'new-jwt' })
    await api.loginUser('new-user', 'test-password')
    const unauthorized = vi.fn()
    api.configureUnauthorizedHandler(unauthorized)

    const oldRejection = expect(oldRequest).rejects.toMatchObject({ message: 'Old session expired', status: 401 })
    rejectOldRequest({
      message: 'Request failed with status code 401',
      config: oldConfig,
      response: { status: 401, data: { message: 'Old session expired' }, config: oldConfig, headers: {} }
    })
    await oldRejection
    expect(localStorage.getItem('authToken')).toBe('new-jwt')
    expect(api.apiClient.defaults.headers.common.Authorization).toBe('Bearer new-jwt')
    expect(unauthorized).not.toHaveBeenCalled()
  })

  it('preserves the normalized API error when session navigation fails', async () => {
    respondWith({ token: 'example-jwt' })
    await api.loginUser('test-user', 'test-password')
    const unauthorized = vi.fn(() => { throw new Error('Navigation was aborted') })
    api.configureUnauthorizedHandler(unauthorized)
    rejectWith(401, { message: 'Session expired' })
    await expect(api.getEvents()).rejects.toMatchObject({ message: 'Session expired', status: 401 })
    expect(unauthorized).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('authToken')).toBeNull()
    expect(api.apiClient.defaults.headers.common.Authorization).toBeUndefined()
  })

  it('provides the session-expired fallback for a 401 with no response body', async () => {
    const unauthorized = vi.fn()
    api.configureUnauthorizedHandler(unauthorized)
    rejectWith(401, undefined)
    await expect(api.getEvents()).rejects.toMatchObject({
      message: 'Your session has expired. Please log in again.',
      status: 401
    })
    expect(unauthorized).toHaveBeenCalledTimes(1)
  })
})

describe('existing endpoint contracts', () => {
  it.each([
    ['getOrgName', [], 'get', '/org'],
    ['getEvents', [], 'get', '/events/'],
    ['getEventById', ['event-1'], 'get', '/events/id/event-1'],
    ['getClientEvents', ['client-1'], 'get', '/events/client/client-1'],
    ['getNonClientEvents', ['client-1'], 'get', '/events/client/client-1/not-registered'],
    ['getEventAttendees', ['event-1'], 'get', '/events/attendees/event-1'],
    ['getEventsByServiceId', ['service-1'], 'get', '/events/service/service-1'],
    ['createEvent', [{ name: 'Workshop' }], 'post', '/events/', { name: 'Workshop' }],
    ['updateEvent', ['event-1', { name: 'Workshop' }], 'put', '/events/update/event-1', { name: 'Workshop' }],
    ['deleteEvent', ['event-1'], 'delete', '/events/event-1'],
    ['getAttendance', [], 'get', '/events/attendance'],
    ['getClients', [], 'get', '/clients'],
    ['getClientById', ['client-1'], 'get', '/clients/id/client-1'],
    ['createClient', [{ firstName: 'Taylor' }], 'post', '/clients', { firstName: 'Taylor' }],
    ['updateClient', ['client-1', { firstName: 'Taylor' }], 'put', '/clients/update/client-1', { firstName: 'Taylor' }],
    ['deleteClientbyId', ['client-1'], 'delete', '/clients/client-1'],
    ['getClientsByZipCode', [], 'get', '/clients/byzip'],
    ['getServices', [], 'get', '/services/'],
    ['getServiceById', ['service-1'], 'get', '/services/id/service-1'],
    ['createService', [{ name: 'Meals' }], 'post', '/services', { name: 'Meals' }],
    ['updateService', ['service-1', { name: 'Meals' }], 'put', '/services/update/service-1', { name: 'Meals' }],
    ['deleteService', ['service-1'], 'delete', '/services/service-1']
  ])('%s preserves the request and returns response.data', async (helper, args, method, url, body) => {
    const inspect = vi.fn()
    const result = { result: 'server data' }
    respondWith(result, inspect)
    await expect(api[helper](...args)).resolves.toEqual(result)
    expect(inspect).toHaveBeenCalledTimes(1)
    const config = inspect.mock.calls[0][0]
    expect(config.method).toBe(method)
    expect(config.url).toBe(url)
    if (body) expect(JSON.parse(config.data)).toEqual(body)
  })

  it.each([
    ['searchClients', { searchBy: 'name', firstName: 'Taylor' }, '/clients/search', { searchBy: 'name', firstName: 'Taylor', lastName: '' }],
    ['searchClients', { searchBy: 'number', phoneNumber: '1234567890' }, '/clients/search', { searchBy: 'number', phoneNumber: '1234567890' }],
    ['searchEvents', { searchBy: 'name', name: 'Workshop' }, '/events/search', { searchBy: 'name', name: 'Workshop' }],
    ['searchEvents', { searchBy: 'date', eventDate: '2026-10-22' }, '/events/search', { searchBy: 'date', eventDate: '2026-10-22' }],
    ['searchServices', { searchBy: 'name', name: 'Meals' }, '/services/search', { searchBy: 'name', name: 'Meals' }],
    ['searchServices', { searchBy: 'description', description: 'Food assistance' }, '/services/search', { searchBy: 'description', description: 'Food assistance' }]
  ])('%s preserves search parameters %j', async (helper, query, url, params) => {
    const inspect = vi.fn()
    respondWith([], inspect)
    await expect(api[helper](query)).resolves.toEqual([])
    const config = inspect.mock.calls[0][0]
    expect(config.method).toBe('get')
    expect(config.url).toBe(url)
    expect(config.params).toEqual(params)
  })

  it.each([
    ['registerAttendee', '/events/register'],
    ['deregisterAttendee', '/events/deregister']
  ])('%s keeps event/client query parameters and the empty PUT body', async (helper, url) => {
    const inspect = vi.fn()
    respondWith('Registration updated', inspect)
    await expect(api[helper]('event-1', 'client-1')).resolves.toBe('Registration updated')
    const config = inspect.mock.calls[0][0]
    expect(config.method).toBe('put')
    expect(config.url).toBe(url)
    expect(config.params).toEqual({ event: 'event-1', client: 'client-1' })
    expect(JSON.parse(config.data)).toEqual({})
  })

  it('sends login credentials and logout removes all persisted authorization', async () => {
    const inspect = vi.fn()
    respondWith({ token: 'example-jwt' }, inspect)
    await expect(api.loginUser('test-user', 'test-password')).resolves.toBe('example-jwt')
    const config = inspect.mock.calls[0][0]
    expect(config.method).toBe('post')
    expect(config.url).toBe('/users/login')
    expect(JSON.parse(config.data)).toEqual({ username: 'test-user', password: 'test-password' })
    api.logoutUser()
    expect(localStorage.getItem('authToken')).toBeNull()
    expect(api.apiClient.defaults.headers.common.Authorization).toBeUndefined()
  })
})


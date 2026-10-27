import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { useRouter } from 'vue-router'
import * as api from '../src/api/api'
import FindClients from '../src/views/findclient.vue'
import FindEvents from '../src/views/findevents.vue'
import FindServices from '../src/views/findservice.vue'
import Dashboard from '../src/views/home.vue'
import DataTable from '../src/components/DataTable.vue'

vi.mock('../src/api/api', () => ({
  getClients: vi.fn(), searchClients: vi.fn(),
  getEvents: vi.fn(), searchEvents: vi.fn(),
  getServices: vi.fn(), searchServices: vi.fn(),
  getAttendance: vi.fn(), getClientsByZipCode: vi.fn()
}))

vi.mock('vue-router', () => ({ useRouter: vi.fn() }))

const wrappers = []
const push = vi.fn()

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function mountView(component) {
  const wrapper = mount(component, {
    global: {
      mocks: { $router: { push } },
      stubs: {
        AttendanceChart: { props: ['label', 'chartData'], template: '<div data-testid="attendance-chart" />' },
        ZipChart: { props: ['label', 'chartData'], template: '<div data-testid="zip-chart" />' }
      }
    }
  })
  wrappers.push(wrapper)
  return wrapper
}

function button(wrapper, text) {
  const match = wrapper.findAll('button').find((item) => item.text() === text)
  expect(match, `Expected a visible button named "${text}"`).toBeTruthy()
  return match
}

beforeEach(() => {
  vi.resetAllMocks()
  useRouter.mockReturnValue({ push })
  for (const helper of Object.values(api)) helper.mockResolvedValue([])
})

afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount()
})

const lists = [
  {
    name: 'clients', component: FindClients,
    getAll: 'getClients', search: 'searchClients',
    option: 'Client Name', input: 'Client first name', searchButton: 'Search Client',
    query: { searchBy: 'name', firstName: 'Taylor', lastName: '' },
    secondaryOption: 'Client Number', secondaryInput: 'Client phone number', secondaryValue: '1234567890',
    secondaryQuery: { searchBy: 'number', phoneNumber: '1234567890' },
    row: { _id: 'client-1', firstName: 'Taylor', lastName: 'Smith', phoneNumber: { primary: '1234567890' }, address: { city: 'Houston' } },
    projected: { _id: 'client-1', name: 'Taylor Smith', phone: '1234567890', city: 'Houston' },
    visible: 'Taylor Smith', route: 'clientdetails', id: 'client-1'
  },
  {
    name: 'events', component: FindEvents,
    getAll: 'getEvents', search: 'searchEvents',
    option: 'Event Name', input: 'Event name', searchButton: 'Search Event',
    query: { searchBy: 'name', name: 'Taylor' },
    secondaryOption: 'Event Date', secondaryInput: 'Event date', secondaryValue: '2026-10-22',
    secondaryQuery: { searchBy: 'date', eventDate: '2026-10-22' },
    row: { _id: 'event-1', name: 'Food workshop', date: '2026-10-22T00:00:00.000Z', address: { line1: '123 Main St' } },
    projected: { _id: 'event-1', name: 'Food workshop', date: '10/22/2026', address: '123 Main St' },
    visible: 'Food workshop', route: 'eventdetails', id: 'event-1'
  },
  {
    name: 'services', component: FindServices,
    getAll: 'getServices', search: 'searchServices',
    option: 'Service Name', input: 'Service name', searchButton: 'Search Service',
    query: { searchBy: 'name', name: 'Taylor' },
    secondaryOption: 'Service Description', secondaryInput: 'Service description', secondaryValue: 'Food assistance',
    secondaryQuery: { searchBy: 'description', description: 'Food assistance' },
    row: { _id: 'service-1', name: 'Meals', description: 'Weekly food assistance' },
    projected: { _id: 'service-1', name: 'Meals', description: 'Weekly food assistance' },
    visible: 'Meals', route: 'servicedetails', id: 'service-1'
  }
]

describe.each(lists)('$name list request states', (list) => {
  it('shows loading before showing an empty successful response', async () => {
    const pending = deferred()
    api[list.getAll].mockReturnValueOnce(pending.promise)
    const wrapper = mountView(list.component)
    await nextTick()
    expect(wrapper.get('[role="status"]').text()).toMatch(/Loading/i)
    expect(wrapper.text()).not.toContain(`No ${list.name} found.`)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)

    pending.resolve([])
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe(`No ${list.name} found.`)
    expect(wrapper.text()).not.toMatch(/Loading/i)
  })

  it('shows a backend-down error and recovers with the visible Retry button', async () => {
    const retry = deferred()
    api[list.getAll]
      .mockRejectedValueOnce(new Error('Unable to reach the server'))
      .mockReturnValueOnce(retry.promise)
    const wrapper = mountView(list.component)
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Unable to reach the server')
    expect(wrapper.text()).not.toContain('[object Object]')
    expect(wrapper.text()).not.toContain(`No ${list.name} found.`)

    await button(wrapper, 'Retry').trigger('click')
    expect(api[list.getAll]).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toMatch(/Loading/i)
    retry.resolve([list.row])
    await flushPromises()
    expect(wrapper.get('table').text()).toContain(list.visible)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('retries the submitted search even if the input changed, then clears to all rows', async () => {
    api[list.search]
      .mockRejectedValueOnce(new Error('Search is temporarily unavailable'))
      .mockResolvedValueOnce([list.row])
    const wrapper = mountView(list.component)
    await flushPromises()
    await wrapper.get('select').setValue(list.option)
    await wrapper.get(`input[aria-label="${list.input}"]`).setValue('  Taylor  ')
    await button(wrapper, list.searchButton).trigger('click')
    await flushPromises()
    expect(api[list.search]).toHaveBeenLastCalledWith(list.query)
    expect(wrapper.get('[role="alert"]').text()).toContain('Search is temporarily unavailable')

    await wrapper.get(`input[aria-label="${list.input}"]`).setValue('Unsubmitted change')
    await button(wrapper, 'Retry').trigger('click')
    await flushPromises()
    expect(api[list.search]).toHaveBeenCalledTimes(2)
    expect(api[list.search]).toHaveBeenLastCalledWith(list.query)
    expect(wrapper.get('table').text()).toContain(list.visible)

    await button(wrapper, 'Clear Search').trigger('click')
    await flushPromises()
    expect(api[list.getAll]).toHaveBeenCalledTimes(2)
    expect(wrapper.get('select').element.value).toBe('')
    expect(wrapper.text()).toContain(`No ${list.name} found.`)
  })

  it('keeps the secondary search mode and Enter-key submission working', async () => {
    api[list.search].mockResolvedValueOnce([list.row])
    const wrapper = mountView(list.component)
    await flushPromises()
    await wrapper.get('select').setValue(list.secondaryOption)
    const input = wrapper.get(`input[aria-label="${list.secondaryInput}"]`)
    await input.setValue(list.secondaryValue)
    await input.trigger('keyup.enter')
    await flushPromises()
    expect(api[list.search]).toHaveBeenCalledTimes(1)
    expect(api[list.search]).toHaveBeenCalledWith(list.secondaryQuery)
    expect(wrapper.get('table').text()).toContain(list.visible)
  })

  it('passes the successful API result into the existing shared table', async () => {
    api[list.getAll].mockResolvedValueOnce([list.row])
    const wrapper = mountView(list.component)
    await flushPromises()
    const table = wrapper.getComponent(DataTable)
    expect(table.props('rows')).toEqual([list.projected])
    expect(table.props('pageSize')).toBe(10)
    expect(table.get('tbody').text()).toContain(list.visible)
    // Row-click emission and the sorting cycle belong to the existing F3 table.
  })

  it('hides page-two rows while searching and starts the new result on page one', async () => {
    const makeRows = (prefix, count) => Array.from({ length: count }, (_, index) => {
      const label = `${prefix} ${String(index + 1).padStart(2, '0')}`
      return {
        ...list.row,
        _id: `${prefix}-${index + 1}`,
        ...(list.name === 'clients' ? { firstName: label, lastName: 'Record' } : { name: label })
      }
    })
    const displayName = (row) => list.name === 'clients' ? `${row.firstName} ${row.lastName}` : row.name
    const originalRows = makeRows('Original', 16)
    const searchRows = makeRows('Filtered', 12)
    const search = deferred()
    api[list.getAll].mockResolvedValueOnce(originalRows)
    api[list.search].mockReturnValueOnce(search.promise)
    const wrapper = mountView(list.component)
    await flushPromises()

    expect(wrapper.get('tbody').findAll('tr')).toHaveLength(10)
    await button(wrapper, 'Next').trigger('click')
    expect(wrapper.text()).toContain('Page 2 of 2')
    expect(wrapper.get('tbody').findAll('tr')).toHaveLength(6)
    expect(wrapper.get('tbody tr td').text()).toBe(displayName(originalRows[10]))

    await wrapper.get('select').setValue(list.option)
    await wrapper.get(`input[aria-label="${list.input}"]`).setValue('Taylor')
    await button(wrapper, list.searchButton).trigger('click')
    expect(api[list.search]).toHaveBeenCalledWith(list.query)
    expect(wrapper.get('[role="status"]').text()).toMatch(/Loading/i)
    expect(wrapper.findComponent(DataTable).exists()).toBe(false)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Original')

    search.resolve(searchRows)
    await flushPromises()
    const table = wrapper.getComponent(DataTable)
    expect(table.text()).toContain('Page 1 of 2')
    expect(table.get('tbody').findAll('tr')).toHaveLength(10)
    expect(table.get('tbody tr td').text()).toBe(displayName(searchRows[0]))
    expect(table.text()).not.toContain(displayName(searchRows[10]))
    expect(wrapper.text()).not.toContain('Original')
    expect(button(table, 'Previous').element.disabled).toBe(true)

    // Exercise the table's existing two sort directions without changing its contract.
    await table.get('thead th').trigger('click')
    expect(table.get('tbody tr td').text()).toBe(displayName(searchRows[0]))
    await table.get('thead th').trigger('click')
    expect(table.get('tbody tr td').text()).toBe(displayName(searchRows[11]))
  })
})

describe('dashboard request states', () => {
  it('keeps each section independent and retries only the failed attendance request', async () => {
    const attendance = deferred()
    const zips = deferred()
    api.getAttendance.mockReturnValueOnce(attendance.promise).mockResolvedValueOnce([
      { _id: 'event-1', name: 'Workshop', date: '2026-10-22T00:00:00.000Z', attendees: ['client-1'] }
    ])
    api.getClientsByZipCode.mockReturnValueOnce(zips.promise)
    const wrapper = mountView(Dashboard)
    await nextTick()
    const attendanceSection = wrapper.get('section[aria-labelledby="attendance-heading"]')
    const zipSection = wrapper.get('section[aria-labelledby="zip-heading"]')
    expect(attendanceSection.text()).toContain('Loading event attendance...')
    expect(zipSection.text()).toContain('Loading clients by ZIP code...')
    expect(wrapper.text()).not.toMatch(/No events found|No clients found/)

    attendance.reject(new Error('Unable to reach the server'))
    zips.resolve([{ _id: '77001', count: 4 }])
    await flushPromises()
    expect(attendanceSection.get('[role="alert"]').text()).toContain('Unable to reach the server')
    expect(zipSection.get('table').text()).toContain('77001')
    expect(zipSection.get('table').text()).toContain('4')
    expect(zipSection.find('[data-testid="zip-chart"]').exists()).toBe(true)

    await button(attendanceSection, 'Retry attendance').trigger('click')
    await flushPromises()
    expect(api.getAttendance).toHaveBeenCalledTimes(2)
    expect(api.getClientsByZipCode).toHaveBeenCalledTimes(1)
    expect(attendanceSection.get('table').text()).toContain('Workshop')
    expect(attendanceSection.get('table').text()).toContain('10/22/2026')
    expect(attendanceSection.find('[data-testid="attendance-chart"]').exists()).toBe(true)
    await attendanceSection.get('tbody tr').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'eventdetails', params: { id: 'event-1' } })
  })

  it('shows an independent ZIP error and successful empty states after retry', async () => {
    api.getAttendance.mockResolvedValueOnce([])
    api.getClientsByZipCode
      .mockRejectedValueOnce(new Error('ZIP report is unavailable'))
      .mockResolvedValueOnce([])
    const wrapper = mountView(Dashboard)
    await flushPromises()
    const attendanceSection = wrapper.get('section[aria-labelledby="attendance-heading"]')
    const zipSection = wrapper.get('section[aria-labelledby="zip-heading"]')
    expect(attendanceSection.text()).toContain('No events found.')
    expect(zipSection.get('[role="alert"]').text()).toContain('ZIP report is unavailable')
    expect(zipSection.text()).not.toContain('No clients found.')
    await button(zipSection, 'Retry ZIP codes').trigger('click')
    await flushPromises()
    expect(api.getAttendance).toHaveBeenCalledTimes(1)
    expect(api.getClientsByZipCode).toHaveBeenCalledTimes(2)
    expect(zipSection.text()).toContain('No clients found.')
    expect(wrapper.findAll('[role="alert"]')).toHaveLength(0)
    expect(wrapper.findAll('table')).toHaveLength(0)
  })
})

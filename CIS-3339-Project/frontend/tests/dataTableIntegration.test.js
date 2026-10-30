import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DataTable from '../src/components/DataTable.vue'

const rows = Array.from({ length: 15 }, (_, i) => ({ _id: String(i), name: `Client ${15 - i}` }))
const props = { columns: [{ key: 'name', label: 'Name' }], rows }
describe('F3 integrated table behavior', () => {
  it('emits the selected record, including after sorting and pagination', async () => {
    const wrapper = mount(DataTable, { props })
    await wrapper.find('th').trigger('click')
    await wrapper.findAll('button')[1].trigger('click')
    await wrapper.find('tbody tr').trigger('click')
    expect(wrapper.emitted('row-click')[0][0]).toEqual(rows.find(row => row.name === 'Client 11'))
    expect(wrapper.text()).toContain('Showing 11-15 of 15')
    wrapper.unmount()
  })
  it('cycles ascending, descending and original order', async () => {
    const wrapper = mount(DataTable, { props })
    await wrapper.find('th').trigger('click')
    expect(wrapper.find('tbody td').text()).toBe('Client 1')
    await wrapper.find('th').trigger('click')
    expect(wrapper.find('tbody td').text()).toBe('Client 15')
    await wrapper.find('th').trigger('click')
    expect(wrapper.find('tbody td').text()).toBe(rows[0].name)
    expect(wrapper.find('th').text()).toBe('Name')
    wrapper.unmount()
  })
  it('resets pagination after new search results and handles an empty result', async () => {
    const wrapper = mount(DataTable, { props })
    await wrapper.findAll('button')[1].trigger('click')
    await wrapper.setProps({ rows: [{ _id: 'new', name: 'New search result' }] })
    expect(wrapper.text()).toContain('Page 1 of 1')
    expect(wrapper.find('tbody td').text()).toBe('New search result')
    await wrapper.setProps({ rows: [] })
    expect(wrapper.text()).toContain('No records found.')
    expect(wrapper.text()).toContain('Showing 0-0 of 0')
    wrapper.unmount()
  })
})

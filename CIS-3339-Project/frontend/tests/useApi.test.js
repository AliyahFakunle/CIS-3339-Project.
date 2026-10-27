import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useApi } from '../src/composables/useApi'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function mountRequest(apiCall) {
  let request
  const wrapper = mount(defineComponent({
    setup() {
      request = useApi(apiCall)
      return () => h('div')
    }
  }))
  return { wrapper, request }
}

describe('useApi', () => {
  it('starts idle and only runs when execute is called', () => {
    const apiCall = vi.fn()
    const { wrapper, request } = mountRequest(apiCall)
    expect(request.data.value).toBeNull()
    expect(request.error.value).toBeNull()
    expect(request.loading.value).toBe(false)
    expect(apiCall).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('shows loading immediately and stores the fulfilled result', async () => {
    const pending = deferred()
    const apiCall = vi.fn(() => pending.promise)
    const { wrapper, request } = mountRequest(apiCall)
    const execution = request.execute('client-id', { firstName: 'Taylor' })
    expect(request.loading.value).toBe(true)
    expect(request.data.value).toBeNull()
    expect(apiCall).toHaveBeenCalledWith('client-id', { firstName: 'Taylor' })
    const rows = [{ _id: 'client-id', firstName: 'Taylor' }]
    pending.resolve(rows)
    await expect(execution).resolves.toEqual(rows)
    expect(request.data.value).toEqual(rows)
    expect(request.loading.value).toBe(false)
    expect(request.error.value).toBeNull()
    wrapper.unmount()
  })

  it('surfaces normalized error messages and recovers on retry', async () => {
    const pending = deferred()
    const apiCall = vi.fn()
      .mockRejectedValueOnce(new Error('Unable to reach the server'))
      .mockImplementationOnce(() => pending.promise)
    const { wrapper, request } = mountRequest(apiCall)
    await expect(request.execute()).resolves.toBeUndefined()
    expect(request.data.value).toBeNull()
    expect(request.error.value).toBe('Unable to reach the server')
    expect(request.loading.value).toBe(false)

    const retry = request.execute()
    expect(request.loading.value).toBe(true)
    expect(request.error.value).toBeNull()
    pending.resolve([])
    await retry
    expect(request.data.value).toEqual([])
    expect(request.loading.value).toBe(false)
    expect(request.error.value).toBeNull()
    wrapper.unmount()
  })

  it('clears previous data before a replacement request', async () => {
    const pending = deferred()
    const apiCall = vi.fn()
      .mockResolvedValueOnce([{ _id: 'old' }])
      .mockImplementationOnce(() => pending.promise)
    const { wrapper, request } = mountRequest(apiCall)
    await request.execute()
    expect(request.data.value).toEqual([{ _id: 'old' }])
    const replacement = request.execute()
    expect(request.data.value).toBeNull()
    pending.reject(new Error('Search failed'))
    await replacement
    expect(request.data.value).toBeNull()
    expect(request.error.value).toBe('Search failed')
    wrapper.unmount()
  })

  it('keeps loading until the newest request settles when an older one finishes first', async () => {
    const first = deferred()
    const second = deferred()
    const apiCall = vi.fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise)
    const { wrapper, request } = mountRequest(apiCall)
    const olderExecution = request.execute()
    const newerExecution = request.execute()
    first.resolve([{ _id: 'older' }])
    await olderExecution
    expect(request.loading.value).toBe(true)
    expect(request.data.value).toBeNull()
    second.resolve([{ _id: 'newer' }])
    await newerExecution
    expect(request.data.value).toEqual([{ _id: 'newer' }])
    expect(request.loading.value).toBe(false)
    wrapper.unmount()
  })

  it('does not overwrite newer results with an older response or error', async () => {
    for (const failOlder of [false, true]) {
      const first = deferred()
      const second = deferred()
      const apiCall = vi.fn()
        .mockImplementationOnce(() => first.promise)
        .mockImplementationOnce(() => second.promise)
      const { wrapper, request } = mountRequest(apiCall)
      const olderExecution = request.execute()
      const newerExecution = request.execute()
      second.resolve([{ _id: 'newer' }])
      await newerExecution
      if (failOlder) first.reject(new Error('Old failure'))
      else first.resolve([{ _id: 'older' }])
      await olderExecution
      expect(request.data.value).toEqual([{ _id: 'newer' }])
      expect(request.error.value).toBeNull()
      expect(request.loading.value).toBe(false)
      wrapper.unmount()
    }
  })

  it('handles a synchronous API failure without leaving loading enabled', async () => {
    const { wrapper, request } = mountRequest(() => {
      throw new Error('Request could not start')
    })
    await request.execute()
    expect(request.error.value).toBe('Request could not start')
    expect(request.loading.value).toBe(false)
    wrapper.unmount()
  })

  it('ignores late results after the component unmounts', async () => {
    const pending = deferred()
    const { wrapper, request } = mountRequest(() => pending.promise)
    const execution = request.execute()
    wrapper.unmount()
    const stateAfterUnmount = {
      data: request.data.value,
      error: request.error.value,
      loading: request.loading.value
    }
    pending.resolve([{ _id: 'too-late' }])
    await execution
    await nextTick()
    expect({
      data: request.data.value,
      error: request.error.value,
      loading: request.loading.value
    }).toEqual(stateAfterUnmount)
  })
})

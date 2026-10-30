import { getCurrentScope, onScopeDispose, ref } from 'vue'

/** API helpers supply the readable Error from the shared Axios interceptor. */
export function useApi(apiCall) {
  const data = ref(null)
  const loading = ref(false)
  const error = ref(null)
  let latestRequest = 0
  let disposed = false

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      latestRequest += 1
    })
  }

  // Consume failures so mount hooks and Retry buttons need no catch blocks.
  async function execute(...args) {
    if (disposed) return
    const request = ++latestRequest
    loading.value = true
    error.value = null
    data.value = null

    try {
      const result = await apiCall(...args)
      if (!disposed && request === latestRequest) data.value = result
      return result
    } catch (requestError) {
      if (!disposed && request === latestRequest) error.value = requestError.message
    } finally {
      if (!disposed && request === latestRequest) loading.value = false
    }
  }

  return { data, loading, error, execute }
}

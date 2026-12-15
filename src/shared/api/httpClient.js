/**
 * Client fetch nhẹ (dùng cho vài API đặc biệt): ghép URL API, lấy CSRF token và xử lý lỗi.
 */
const rawBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
const apiBase = rawBase.endsWith('/api') ? rawBase : rawBase ? `${rawBase}/api` : '/api'

// Ghép đường dẫn API với địa chỉ BE (VITE_API_URL).
export function resolveApiUrl(path) {
  if (!path) return apiBase
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }
  const cleanPath = (path.startsWith('/') ? path : `/${path}`).replace(/^\/api(?=\/|$)/, '')
  return `${apiBase}${cleanPath}`
}

let csrfPromise
export function resetCsrf() { csrfPromise = undefined }

// Lấy CSRF token một lần rồi dùng lại.
async function csrf() {
  if (!csrfPromise) csrfPromise = httpClient('/csrf').catch(error => { resetCsrf(); throw error })
  return csrfPromise
}

// Gọi API bằng fetch, tự gắn token/CSRF và đọc JSON trả về.
export async function httpClient(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const jwtToken = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  const csrfToken = (!jwtToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) ? await csrf() : null

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const resolvedUrl = resolveApiUrl(path)

  const response = await fetch(resolvedUrl, {
    ...options,
    credentials: 'include',
    headers: {
      ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
      ...(csrfToken ? { [csrfToken.headerName]: csrfToken.token } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const error = new Error(body?.message || `Request failed (${response.status}). Please try again.`)
    error.status = response.status
    error.code = body?.code
    if (response.status === 401 || response.status === 403) resetCsrf()
    throw error
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

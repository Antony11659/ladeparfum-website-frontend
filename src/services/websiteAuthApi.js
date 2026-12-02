const ordersBase = import.meta.env.VITE_ORDERS_API_BASE_URL?.replace(/\/+$/, '')

export class WebsiteAuthError extends Error {
  constructor(status) {
    super('Website authentication request failed')
    this.status = status
  }
}

async function request(path, { method = 'GET', body, token, signal, expectedStatus = 200 } = {}) {
  if (!ordersBase) throw new WebsiteAuthError(503)

  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const timeout = AbortSignal.timeout(15000)
  const response = await fetch(`${ordersBase}/${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
  })

  if (response.status !== expectedStatus) throw new WebsiteAuthError(response.status)
  if (expectedStatus !== 204) return response.json()
}

function readCustomer(result) {
  const customer = result?.customer
  if (typeof customer?.phone !== 'string' || (customer.name !== null && typeof customer.name !== 'string')) {
    throw new WebsiteAuthError()
  }
  return customer
}

export const websiteAuthApi = {
  register: (body) => request('auth/register', { method: 'POST', body, expectedStatus: 204 }),
  async login(body, token) {
    const result = await request('auth/login', { method: 'POST', body, token })
    if (result?.authenticated !== true || typeof result.sessionToken !== 'string' || !result.sessionToken) {
      throw new WebsiteAuthError()
    }
    return result.sessionToken
  },
  async session(token, signal) {
    const result = await request('auth/session', { token, signal }).catch((error) => {
      if (error.status === 401) return { authenticated: false }
      throw error
    })
    if (typeof result?.authenticated !== 'boolean') throw new WebsiteAuthError()
    return result.authenticated ? readCustomer(result) : null
  },
  async updateProfile(token, name) {
    return readCustomer(await request('customer/profile', { method: 'PATCH', token, body: { name } }))
  },
  logout: (token) => request('auth/logout', { method: 'POST', token, expectedStatus: 204 }),
}

export function authErrorMessage(error) {
  switch (error.status) {
    case 400:
      return 'Проверьте номер телефона и PIN-код.'
    case 401:
      return 'Неверный номер телефона или PIN-код.'
    case 429:
      return 'Слишком много попыток. Подождите и попробуйте снова.'
    case 503:
      return 'Сервис временно недоступен. Попробуйте позже.'
    default:
      return 'Не удалось выполнить запрос. Проверьте подключение и попробуйте снова.'
  }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckoutAttemptError, checkoutAttemptIdentityError, validCheckoutIdentity } from '../services/checkoutAttempt.js'
import { createWebsiteOrder } from '../services/websiteOrdersApi.js'
import { websiteAuthApi } from '../services/websiteAuthApi.js'
import { CustomerSessionContext } from './customerSessionContext.js'

const storageKey = 'ladeparfum_customer_session_v1'
const signedOut = { state: 'signedOut', token: null }

function restoreSession() {
  try {
    const token = localStorage.getItem(storageKey)
    if (token) return { state: 'checking', token }
  } catch {
    // Authentication can still work for the current page when storage is blocked.
  }
  return signedOut
}

function saveToken(token, previousToken) {
  try {
    if (token) localStorage.setItem(storageKey, token)
    else if (localStorage.getItem(storageKey) === previousToken) localStorage.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}

export default function CustomerSessionProvider({ children }) {
  const [session, setSession] = useState(restoreSession)
  const [pending, setPending] = useState(false)
  const operation = useRef(false)
  const { state, token } = session

  useEffect(() => {
    if (state !== 'checking') return
    const controller = new AbortController()

    websiteAuthApi.session(token, controller.signal).then((customer) => {
      if (controller.signal.aborted) return
      if (customer) {
        setSession((current) => ({ ...current, state: 'authenticated', customer }))
      } else {
        saveToken(null, token)
        setSession(signedOut)
      }
    }).catch(() => {
      if (!controller.signal.aborted) setSession((current) => ({ ...current, state: 'unverified' }))
    })

    return () => controller.abort()
  }, [state, token])

  async function authenticate(credentials, register, name) {
    if (operation.current || state === 'checking') return
    operation.current = true
    setPending(true)
    let registered = false
    try {
      if (register) {
        await websiteAuthApi.register(name ? { ...credentials, name } : credentials)
        registered = true
      }
      const newToken = await websiteAuthApi.login(credentials, token)
      const persisted = saveToken(newToken)
      setSession({ state: 'checking', token: newToken, persisted })
      return { authenticated: true }
    } catch (error) {
      return { error, registered }
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  async function logout() {
    if (operation.current) return
    operation.current = true
    setPending(true)
    try {
      await websiteAuthApi.logout(token)
      saveToken(null, token)
      setSession(signedOut)
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  async function updateName(name) {
    if (operation.current || state !== 'authenticated') return false
    operation.current = true
    setPending(true)
    try {
      const customer = await websiteAuthApi.updateProfile(token, name)
      setSession((current) => ({ ...current, customer }))
      return true
    } catch (error) {
      if (error.status === 401) {
        saveToken(null, token)
        setSession(signedOut)
      }
      throw error
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  const checkoutCustomerId = state === 'signedOut' ? null : session.customer?.id
  const checkoutSessionReady = !pending && (state === 'signedOut'
    || (state === 'authenticated' && typeof checkoutCustomerId === 'string' && validCheckoutIdentity(checkoutCustomerId)))
  function submitCheckout(attempt, signal) {
    if (!checkoutSessionReady || operation.current) throw new Error('Customer session is pending')
    const identityError = checkoutAttemptIdentityError(attempt, checkoutCustomerId)
    if (identityError) throw new CheckoutAttemptError(identityError)
    return createWebsiteOrder({ payload: attempt.payload, idempotencyKey: attempt.idempotencyKey, signal, token })
  }

  const loadOrders = useCallback(async (selection, signal) => {
    try {
      return await websiteAuthApi.orders(selection, token, signal)
    } catch (error) {
      if (error.status === 401 && !signal.aborted) {
        saveToken(null, token)
        setSession((current) => current.token === token ? signedOut : current)
      }
      throw error
    }
  }, [token])

  const watchOrderSession = useCallback(() => {
    function sync(event) {
      if (event && event.key !== storageKey && event.key !== null) return
      const stored = restoreSession()
      setSession((current) => current.token === stored.token || (!event && current.persisted === false)
        ? current : stored)
    }

    sync()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function retrySession() {
    if (state === 'unverified' && !operation.current) setSession((current) => ({ ...current, state: 'checking' }))
  }

  return (
    <CustomerSessionContext.Provider value={{ checkoutSessionReady, checkoutCustomerId, submitCheckout, loadOrders, watchOrderSession, state, customer: session.customer, updateName, persisted: session.persisted, pending, authenticate, logout, retrySession }}>
      {children}
    </CustomerSessionContext.Provider>
  )
}

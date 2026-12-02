import { useEffect, useRef, useState } from 'react'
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

    websiteAuthApi.session(token, controller.signal).then((authenticated) => {
      if (controller.signal.aborted) return
      if (authenticated) {
        setSession({ state: 'authenticated', token })
      } else {
        saveToken(null, token)
        setSession(signedOut)
      }
    }).catch(() => {
      if (!controller.signal.aborted) setSession({ state: 'unverified', token })
    })

    return () => controller.abort()
  }, [state, token])

  async function authenticate(credentials, register) {
    if (operation.current || state === 'checking') return
    operation.current = true
    setPending(true)
    let registered = false
    try {
      if (register) {
        await websiteAuthApi.register(credentials)
        registered = true
      }
      const newToken = await websiteAuthApi.login(credentials, token)
      const persisted = saveToken(newToken)
      setSession({ state: 'authenticated', token: newToken, persisted })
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

  function retrySession() {
    if (state === 'unverified' && !operation.current) setSession({ state: 'checking', token })
  }

  return (
    <CustomerSessionContext.Provider value={{ state, persisted: session.persisted, pending, authenticate, logout, retrySession }}>
      {children}
    </CustomerSessionContext.Provider>
  )
}

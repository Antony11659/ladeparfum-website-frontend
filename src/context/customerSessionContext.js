import { createContext, useContext } from 'react'

export const CustomerSessionContext = createContext(null)

export function useCustomerSession() {
  return useContext(CustomerSessionContext)
}

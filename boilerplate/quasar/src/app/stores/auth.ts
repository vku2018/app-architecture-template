/**
 * DDD-DOMAIN-PURITY-QUASAR: Refactored Pinia store for JWT Auth.
 * Standard §3: State Machine compliance
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { 
  User, 
  LoginCredentials, 
  RegisterCredentials, 
  AuthResult, 
  RegisterResult 
} from '../../entities/auth/model'
import { authPortInstance } from '../../shared/api/auth'
import type { AuthState } from '../features/auth/machine'
import { 
  createInitialAuthState,
  authTransitions,
  isAuthError,
  isAuthenticated as isAuthStateAuthenticated,
} from '../features/auth/machine'

export const useAuthStore = defineStore('auth', () => {
  // State machine - single source of truth
  const state = ref<AuthState>(createInitialAuthState())
  
  // Computed properties for backward compatibility
  const user = computed(() => {
    if (isAuthStateAuthenticated(state.value)) {
      return state.value.user
    }
    return null
  })
  
  const loading = computed(() => {
    return state.value.status === 'authenticating' || 
           state.value.status === 'registering' ||
           state.value.status === 'logging-out'
  })
  
  const error = computed(() => {
    if (isAuthError(state.value)) {
      return state.value.error
    }
    return null
  })
  
  const correlationId = computed(() => {
    if (isAuthError(state.value)) {
      return state.value.correlationId || null
    }
    return null
  })
  
  const hasCheckedAuth = ref(false)
  
  const isAuthenticated = computed(() => state.value.status === 'authenticated')

  async function login(username: string, password: string): Promise<boolean> {
    // Can only login from idle state
    if (state.value.status !== 'idle') {
      return false
    }
    
    // Transition: idle → authenticating
    state.value = authTransitions.startAuth(state.value)
    
    try {
      const result: AuthResult = await authPortInstance.login({ username, password })
      if (result.success && result.user) {
        // Transition: authenticating → authenticated
        state.value = authTransitions.authSuccess(state.value, result.user)
        return true
      }
      
      // Transition: authenticating → error
      state.value = authTransitions.authError(
        state.value,
        result.error || 'Login failed',
        // Extract correlation ID from error message if present
        (result.error?.match(/\(Ref: (req_\w+)\)/) || [])[1]
      )
      return false
    } catch {
      // Transition: authenticating → error (unexpected error)
      state.value = authTransitions.authError(state.value, 'Unexpected error occurred')
      return false
    }
  }

  async function register(username: string, email: string, password: string): Promise<boolean> {
    // Can only register from idle state
    if (state.value.status !== 'idle') {
      return false
    }
    
    // Transition: idle → registering
    state.value = authTransitions.startRegister(state.value)
    
    try {
      const result: RegisterResult = await authPortInstance.register({ username, email, password })
      if (result.success) {
        // Transition: registering → idle (success, redirect to login)
        state.value = authTransitions.registerSuccess(state.value)
        return true
      }
      
      // Transition: registering → error
      state.value = authTransitions.authError(
        state.value,
        result.error || 'Registration failed'
      )
      return false
    } catch {
      // Transition: registering → error (unexpected error)
      state.value = authTransitions.authError(state.value, 'Unexpected error occurred')
      return false
    }
  }

  async function logout(): Promise<void> {
    // Can only logout from authenticated state
    if (state.value.status !== 'authenticated') {
      return
    }
    
    // Transition: authenticated → logging-out
    state.value = authTransitions.startLogout(state.value)
    
    try {
      await authPortInstance.logout()
    } catch {
      // Ignore logout errors, still clear local state
    }
    
    // Transition: logging-out → idle
    state.value = authTransitions.logoutComplete(state.value)
  }

  async function checkAuth(): Promise<void> {
    try {
      const result = await authPortInstance.checkAuth()
      if (result) {
        // Transition: any → authenticated
        state.value = { status: 'authenticated', user: result, error: null }
      } else {
        // Transition: any → idle
        state.value = createInitialAuthState()
      }
    } catch {
      state.value = createInitialAuthState()
    } finally {
      hasCheckedAuth.value = true
    }
  }

  async function refreshSession(): Promise<boolean> {
    // Can only refresh from authenticated state
    if (state.value.status !== 'authenticated') {
      return false
    }
    
    try {
      const result = await authPortInstance.refreshToken()
      if (result.success && result.user) {
        // Stay in authenticated state with updated user
        state.value = { status: 'authenticated', user: result.user, error: null }
        return true
      }
      return false
    } catch {
      return false
    }
  }

  /** Clear error state and return to idle */
  function clearError(): void {
    if (isAuthError(state.value)) {
      state.value = authTransitions.clearError(state.value)
    }
  }

  return {
    // State machine (primary API)
    state,
    
    // Computed properties (backward compatibility)
    user,
    loading,
    error,
    correlationId,
    isAuthenticated,
    hasCheckedAuth,
    
    // Actions
    login,
    register,
    logout,
    checkAuth,
    refreshSession,
    clearError,
  }
})

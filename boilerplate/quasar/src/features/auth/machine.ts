/**
 * Auth State Machine - Standard §3 compliance
 * 
 * Explicit state machine for authentication flow.
 * Replaces implicit boolean flags (loading, error, user) with typed states.
 * 
 * State transitions:
 *   idle → authenticating → authenticated
 *                      ↘ error
 *   idle → registering → registered
 *                      ↘ error
 *   authenticated → logging-out → idle
 *   error → idle (on error clear)
 */

import type { User } from '../../entities/auth/model'

/** Auth state variants */
export type AuthStatus = 
  | 'idle'
  | 'authenticating'
  | 'registering'
  | 'authenticated'
  | 'logging-out'
  | 'error'

/** Base auth state (all states have status) */
export interface AuthStateBase {
  status: AuthStatus
}

/** Idle state - no auth action in progress */
export interface AuthStateIdle extends AuthStateBase {
  status: 'idle'
  user: null
  error: null
}

/** Authenticating state - login in progress */
export interface AuthStateAuthenticating extends AuthStateBase {
  status: 'authenticating'
  user: null
  error: null
}

/** Registering state - registration in progress */
export interface AuthStateRegistering extends AuthStateBase {
  status: 'registering'
  user: null
  error: null
}

/** Authenticated state - user is logged in */
export interface AuthStateAuthenticated extends AuthStateBase {
  status: 'authenticated'
  user: User
  error: null
}

/** Logging out state - logout in progress */
export interface AuthStateLoggingOut extends AuthStateBase {
  status: 'logging-out'
  user: User | null  // user still present until logout completes
  error: null
}

/** Error state - auth action failed */
export interface AuthStateError extends AuthStateBase {
  status: 'error'
  user: null
  error: string
  correlationId?: string  // Optional correlation ID for tracing
}

/** Union of all possible auth states */
export type AuthState = 
  | AuthStateIdle
  | AuthStateAuthenticating
  | AuthStateRegistering
  | AuthStateAuthenticated
  | AuthStateLoggingOut
  | AuthStateError

/** Type guard: is state idle? */
export function isAuthIdle(state: AuthState): state is AuthStateIdle {
  return state.status === 'idle'
}

/** Type guard: is state authenticating? */
export function isAuthenticating(state: AuthState): state is AuthStateAuthenticating {
  return state.status === 'authenticating'
}

/** Type guard: is state registering? */
export function isRegistering(state: AuthState): state is AuthStateRegistering {
  return state.status === 'registering'
}

/** Type guard: is state authenticated? */
export function isAuthenticated(state: AuthState): state is AuthStateAuthenticated {
  return state.status === 'authenticated'
}

/** Type guard: is state logging out? */
export function isLoggingOut(state: AuthState): state is AuthStateLoggingOut {
  return state.status === 'logging-out'
}

/** Type guard: is state error? */
export function isAuthError(state: AuthState): state is AuthStateError {
  return state.status === 'error'
}

/** Create initial idle state */
export function createInitialAuthState(): AuthStateIdle {
  return {
    status: 'idle',
    user: null,
    error: null,
  }
}

/** State transition helpers */
export const authTransitions = {
  /** idle → authenticating */
  startAuth(state: AuthStateIdle): AuthStateAuthenticating {
    return { status: 'authenticating', user: null, error: null }
  },

  /** idle → registering */
  startRegister(state: AuthStateIdle): AuthStateRegistering {
    return { status: 'registering', user: null, error: null }
  },

  /** authenticating → authenticated */
  authSuccess(state: AuthStateAuthenticating, user: User): AuthStateAuthenticated {
    return { status: 'authenticated', user, error: null }
  },

  /** registering → registered (→ idle) */
  registerSuccess(state: AuthStateRegistering): AuthStateIdle {
    return { status: 'idle', user: null, error: null }
  },

  /** authenticating/registering → error */
  authError(
    state: AuthStateAuthenticating | AuthStateRegistering,
    error: string,
    correlationId?: string
  ): AuthStateError {
    return { 
      status: 'error', 
      user: null, 
      error,
      correlationId 
    }
  },

  /** authenticated → logging-out */
  startLogout(state: AuthStateAuthenticated): AuthStateLoggingOut {
    return { status: 'logging-out', user: state.user, error: null }
  },

  /** logging-out → idle */
  logoutComplete(state: AuthStateLoggingOut): AuthStateIdle {
    return { status: 'idle', user: null, error: null }
  },

  /** error → idle */
  clearError(state: AuthStateError): AuthStateIdle {
    return { status: 'idle', user: null, error: null }
  },
}

/**
 * QUASAR-COMPOSABLE-PATTERN: Login composable (ViewModel).
 * 
 * Extracts business logic from LoginPage.vue:
 * - Form validation
 * - Authentication API call
 * - Error handling
 * - Router navigation
 * 
 * Page (View) only composes this composable + template.
 */

import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/app/stores/auth'

export function useLogin() {
  const router = useRouter()
  const authStore = useAuthStore()

  // Form state
  const username = ref('')
  const password = ref('')
  
  // Error state
  const usernameError = ref('')
  const passwordError = ref('')
  const generalError = ref('')
  const correlationId = ref('')
  
  // Loading state (prevents double-submit)
  const isSubmitting = ref(false)

  // Validation
  const isEmpty = computed(() => !username.value || !password.value)

  function clearFieldError(field: 'username' | 'password'): void {
    if (field === 'username') {
      usernameError.value = ''
    } else {
      passwordError.value = ''
    }
  }

  function validateForm(): boolean {
    let hasError = false
    
    if (!username.value) {
      usernameError.value = 'Username is required'
      hasError = true
    }
    
    if (!password.value) {
      passwordError.value = 'Password is required'
      hasError = true
    }
    
    return !hasError
  }

  async function handleSubmit(): Promise<void> {
    // Clear previous errors
    usernameError.value = ''
    passwordError.value = ''
    generalError.value = ''
    correlationId.value = ''

    // Validate
    if (!validateForm()) {
      return
    }

    // Submit with loading state
    isSubmitting.value = true
    try {
      const success = await authStore.login(username.value, password.value)
      
      if (success) {
        router.push('/landing')
      } else {
        generalError.value = authStore.error || 'Invalid username or password'
        
        // Extract correlation ID from error message
        const match = authStore.error?.match(/\(Ref: (req_\w+)\)/)
        if (match) {
          correlationId.value = match[1]
        }
        
        // Clear password on error
        password.value = ''
      }
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    // Form state
    username,
    password,
    
    // Error state
    usernameError,
    passwordError,
    generalError,
    correlationId,
    
    // Loading state
    isSubmitting,
    
    // Validation
    isEmpty,
    
    // Actions
    clearFieldError,
    handleSubmit,
  }
}

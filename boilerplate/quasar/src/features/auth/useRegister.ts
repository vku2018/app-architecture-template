/**
 * QUASAR-COMPOSABLE-PATTERN: Register composable (ViewModel).
 * 
 * Extracts business logic from RegisterPage.vue:
 * - Form validation (username, email, password)
 * - Registration API call
 * - Error handling
 * - Router navigation
 * 
 * Page (View) only composes this composable + template.
 */

import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/app/stores/auth'

export function useRegister() {
  const router = useRouter()
  const authStore = useAuthStore()

  // Form state
  const username = ref('')
  const email = ref('')
  const password = ref('')
  
  // Error state
  const usernameError = ref('')
  const emailError = ref('')
  const passwordError = ref('')
  const generalError = ref('')
  
  // Loading state (prevents double-submit)
  const isSubmitting = ref(false)

  function clearFieldError(field: 'username' | 'email' | 'password'): void {
    if (field === 'username') {
      usernameError.value = ''
    } else if (field === 'email') {
      emailError.value = ''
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
    
    if (!email.value || !email.value.includes('@')) {
      emailError.value = 'Valid email is required'
      hasError = true
    }
    
    if (password.value.length < 6) {
      passwordError.value = 'Password must be at least 6 characters'
      hasError = true
    }
    
    return !hasError
  }

  async function handleSubmit(): Promise<void> {
    // Clear previous errors
    usernameError.value = ''
    emailError.value = ''
    passwordError.value = ''
    generalError.value = ''

    // Validate
    if (!validateForm()) {
      return
    }

    // Submit with loading state
    isSubmitting.value = true
    try {
      const success = await authStore.register(username.value, email.value, password.value)
      
      if (success) {
        router.push('/')
      } else {
        generalError.value = authStore.error || 'Registration failed'
      }
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    // Form state
    username,
    email,
    password,
    
    // Error state
    usernameError,
    emailError,
    passwordError,
    generalError,
    
    // Loading state
    isSubmitting,
    
    // Actions
    clearFieldError,
    handleSubmit,
  }
}

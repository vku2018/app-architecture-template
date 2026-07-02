<template>
  <div class="flex flex-center column" style="min-height: 100vh;">
    <q-card class="q-pa-md" style="width: 400px; max-width: 90vw;">
      <q-card-section>
        <div class="text-h6 text-center">Login</div>
        <div v-if="isDev" class="text-caption text-grey text-center q-mt-sm" data-testid="login-demo-credentials">
          Demo: Username: <strong>admin</strong> / Password: <strong>admin123</strong>
        </div>
      </q-card-section>

      <q-card-section>
        <q-form @submit.prevent="handleSubmit">
          <q-input
            v-model="username"
            label="Username"
            outlined
            dense
            :error="!!usernameError"
            :error-message="usernameError"
            data-testid="login-username-input"
            @update:model-value="clearFieldError('username')"
          />

          <q-input
            v-model="password"
            label="Password"
            type="password"
            outlined
            dense
            class="q-mt-sm"
            :error="!!passwordError"
            :error-message="passwordError"
            data-testid="login-password-input"
            @update:model-value="clearFieldError('password')"
          />

          <div v-if="generalError" class="text-negative text-center q-mt-sm" data-testid="login-general-error">
            {{ generalError }}
            <span v-if="correlationId" class="text-caption q-ml-sm">(Ref: {{ correlationId }})</span>
          </div>

          <q-btn
            type="submit"
            color="primary"
            label="Login"
            class="full-width q-mt-md"
            :style="buttonStyle"
            :disabled="isEmpty || isSubmitting"
            :loading="isSubmitting"
            data-testid="login-submit-button"
          />
        </q-form>
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLogin } from '../features/auth/useLogin'

const {
  username,
  password,
  usernameError,
  passwordError,
  generalError,
  correlationId,
  isSubmitting,
  isEmpty,
  clearFieldError,
  handleSubmit,
} = useLogin()

const isDev = import.meta.env.DEV

const buttonStyle = computed(() => {
  if (isEmpty.value) {
    return {
      opacity: '0.5',
      cursor: 'not-allowed',
    }
  }
  return {
    opacity: '1',
    cursor: 'pointer',
  }
})
</script>

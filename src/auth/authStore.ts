import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { createId } from '../lib/id'
import { createSalt, hashPassword } from './crypto'

export type AuthError =
  | 'invalid-credentials'
  | 'login-taken'
  | 'email-taken'
  | 'invalid-input'
  | 'invalid-email'
  | 'protected-account'

export interface AuthUser {
  id: string
  login: string
  /** Email нужен для доступа к семейным гаражам. */
  email?: string
  salt: string
  passwordHash: string
  createdAt: string
}

export const MIN_LOGIN_LENGTH = 3
export const MIN_PASSWORD_LENGTH = 8

export const AUTH_ERRORS: Record<AuthError, string> = {
  'invalid-credentials': 'Неверный логин или пароль',
  'login-taken': 'Такой логин уже занят',
  'email-taken': 'Этот email уже привязан к другому аккаунту',
  'invalid-input': `Логин от ${MIN_LOGIN_LENGTH} символов, пароль от ${MIN_PASSWORD_LENGTH} символов`,
  'invalid-email': 'Укажите корректный email, например name@example.com',
  'protected-account': 'Демо-аккаунт защищён: логин нельзя изменить, аккаунт нельзя удалить',
}

export const DEMO_CREDENTIALS = { login: 'demo', password: 'demo12345' }

export const DEMO_USER_ID = 'demo-user'

export const DEMO_USER_EMAIL = 'demo@example.com'

/** Демо-аккаунт для свежего localStorage: пароль уже хэширован с солью. */
const DEMO_USER: AuthUser = {
  id: DEMO_USER_ID,
  login: DEMO_CREDENTIALS.login,
  email: DEMO_USER_EMAIL,
  salt: 'car-service-book-demo-salt',
  passwordHash: '8413ea22dd7aecf6c9051bc06e6f991de8c89f9007ce083b72c398a46eea15f1',
  createdAt: '2026-01-01T00:00:00.000Z',
}

interface AuthState {
  users: AuthUser[]
  currentUserId: string | null
  error: AuthError | null
  pending: boolean
  hasHydrated: boolean

  login: (login: string, password: string) => Promise<boolean>
  register: (login: string, email: string, password: string) => Promise<boolean>
  /** Позволяет существующим аккаунтам указать email для семейных гаражей. */
  setEmail: (userId: string, email: string) => boolean
  /** Меняет логин. Возвращает ошибку или null при успехе. */
  updateLogin: (userId: string, login: string) => AuthError | null
  /** Удаляет текущий аккаунт. Демо-аккаунт защищён от удаления. */
  deleteAccount: (userId: string) => boolean
  logout: () => void
  clearError: () => void
  setHasHydrated: (value: boolean) => void
}

function normalize(login: string): string {
  return login.trim().toLowerCase()
}

export function normalizeEmail(email: string | undefined): string {
  return (email ?? '').trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function isValid(login: string, password: string): boolean {
  return login.length >= MIN_LOGIN_LENGTH && password.length >= MIN_PASSWORD_LENGTH
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      users: [DEMO_USER],
      currentUserId: DEMO_USER.id,
      error: null,
      pending: false,
      hasHydrated: false,

      login: async (login, password) => {
        const key = normalize(login)
        set({ pending: true, error: null })

        if (!isValid(key, password)) {
          set({ pending: false, error: 'invalid-input' })
          return false
        }

        const user = get().users.find((candidate) => candidate.login === key)
        const passwordHash = user ? await hashPassword(password, user.salt) : null

        if (!user || user.passwordHash !== passwordHash) {
          set({ pending: false, error: 'invalid-credentials' })
          return false
        }

        set({ pending: false, error: null, currentUserId: user.id })
        return true
      },

      register: async (login, email, password) => {
        const key = normalize(login)
        const normalizedEmail = normalizeEmail(email)
        set({ pending: true, error: null })

        if (!isValid(key, password)) {
          set({ pending: false, error: 'invalid-input' })
          return false
        }

        if (!isValidEmail(normalizedEmail)) {
          set({ pending: false, error: 'invalid-email' })
          return false
        }

        if (get().users.some((candidate) => candidate.login === key)) {
          set({ pending: false, error: 'login-taken' })
          return false
        }

        if (
          get().users.some(
            (candidate) => normalizeEmail(candidate.email) === normalizedEmail,
          )
        ) {
          set({ pending: false, error: 'email-taken' })
          return false
        }

        const salt = createSalt()
        const user: AuthUser = {
          id: createId(),
          login: key,
          email: normalizedEmail,
          salt,
          passwordHash: await hashPassword(password, salt),
          createdAt: new Date().toISOString(),
        }

        set((state) => ({
          users: [...state.users, user],
          currentUserId: user.id,
          pending: false,
          error: null,
        }))

        return true
      },

      setEmail: (userId, email) => {
        const normalizedEmail = normalizeEmail(email)

        if (!isValidEmail(normalizedEmail)) {
          set({ error: 'invalid-email' })
          return false
        }

        if (
          get().users.some(
            (candidate) =>
              candidate.id !== userId && normalizeEmail(candidate.email) === normalizedEmail,
          )
        ) {
          set({ error: 'email-taken' })
          return false
        }

        set((state) => ({
          users: state.users.map((user) =>
            user.id === userId ? { ...user, email: normalizedEmail } : user,
          ),
          error: null,
        }))

        return true
      },

      updateLogin: (userId, login) => {
        const key = normalize(login)

        if (userId === DEMO_USER_ID) {
          set({ error: 'protected-account' })
          return 'protected-account'
        }

        if (!get().users.some((user) => user.id === userId)) {
          set({ error: 'invalid-credentials' })
          return 'invalid-credentials'
        }

        if (key.length < MIN_LOGIN_LENGTH) {
          set({ error: 'invalid-input' })
          return 'invalid-input'
        }

        if (
          get().users.some(
            (candidate) => candidate.id !== userId && candidate.login === key,
          )
        ) {
          set({ error: 'login-taken' })
          return 'login-taken'
        }

        set((state) => ({
          users: state.users.map((user) =>
            user.id === userId ? { ...user, login: key } : user,
          ),
          error: null,
        }))

        return null
      },

      deleteAccount: (userId) => {
        if (userId === DEMO_USER_ID) {
          set({ error: 'protected-account' })
          return false
        }

        const { currentUserId, users } = get()
        if (currentUserId !== userId || !users.some((user) => user.id === userId)) {
          return false
        }

        set({
          users: users.filter((user) => user.id !== userId),
          currentUserId: null,
          error: null,
        })

        return true
      },

      logout: () => set({ currentUserId: null, error: null }),

      clearError: () => set({ error: null }),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: 'car-service-book-auth',
      version: 3,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        users: state.users,
        currentUserId: state.currentUserId,
      }),
      migrate: (persisted) => {
        const previous = (persisted ?? {}) as Partial<AuthState>
        const users = (previous.users ?? []).filter((user) => user.login !== DEMO_CREDENTIALS.login)
        return {
          users: [...users, DEMO_USER],
          currentUserId: previous.currentUserId ?? DEMO_USER.id,
        }
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    },
  ),
)

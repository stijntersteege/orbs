import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import '@/i18n'

afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
  localStorage.clear()
})

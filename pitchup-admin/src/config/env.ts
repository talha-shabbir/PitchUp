/**
 * Central place for configuration read from Vite environment variables.
 * Default points to the NestJS dev server so `npm run dev` works out of the box.
 */
const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'

// Remove trailing slashes so we can always write `${API_BASE_URL}/path`.
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

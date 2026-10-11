/** Response of POST /auth/login (verified in pitchup-backend auth.service.ts). */
export interface LoginResponse {
  access_token: string
}

/** Response of GET /admin/me (verified in pitchup-backend admin.service.ts). */
export interface AdminProfile {
  id: string
  name: string
  email: string
  isAdmin: boolean
  createdAt: string
}

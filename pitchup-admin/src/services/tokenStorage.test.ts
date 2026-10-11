import { describe, expect, it } from 'vitest'
import { makeToken } from '../test/helpers'
import { clearToken, getToken, isTokenExpired, setToken } from './tokenStorage'

describe('token storage', () => {
  it('stores, reads and clears the token', () => {
    expect(getToken()).toBeNull()
    setToken('abc')
    expect(getToken()).toBe('abc')
    clearToken()
    expect(getToken()).toBeNull()
  })
})

describe('isTokenExpired', () => {
  it('is false for a token that expires in the future', () => {
    expect(isTokenExpired(makeToken(3600))).toBe(false)
  })
  it('is true for a token that already expired', () => {
    expect(isTokenExpired(makeToken(-10))).toBe(true)
  })
  it('is true for garbage that is not a JWT', () => {
    expect(isTokenExpired('not-a-jwt')).toBe(true)
    expect(isTokenExpired('a.%%%.c')).toBe(true)
    expect(isTokenExpired('')).toBe(true)
  })
})

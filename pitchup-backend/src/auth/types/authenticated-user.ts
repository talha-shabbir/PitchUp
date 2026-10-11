/**
 * The object that JwtStrategy.validate() attaches to `req.user`.
 * It is built from the DATABASE on every request, never copied blindly
 * from the token, so suspending an account takes effect immediately.
 */
export interface AuthenticatedUser {
  userId: string;
  email: string;
  isAdmin: boolean;
}

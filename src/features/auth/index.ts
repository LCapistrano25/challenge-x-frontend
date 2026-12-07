export { AuthProvider } from './AuthProvider';
export { useAuth } from './useAuth';
export { simulateMicrosoftLogin } from './api/auth.api';
export { hasPendingMicrosoftOAuthState } from './lib/microsoft-oauth';
export {
  PROFILE_PATH,
  ROLE_HOME,
  ROLE_LABEL,
  TERMS_ACCEPT_PATH,
  homePathFor,
  needsProfile,
  needsTerms,
} from './roles';
export { ROLES } from './types';
export { ABOUT_MAX } from './types';
export type { MyProfile, Role, User } from './types';
export { LoginPage } from './pages/LoginPage';
export { MicrosoftCallbackPage } from './pages/MicrosoftCallbackPage';
export { CompleteProfilePage } from './pages/CompleteProfilePage';
export { TermsAcceptancePage } from './pages/TermsAcceptancePage';
export { ProfilePage } from './pages/ProfilePage';

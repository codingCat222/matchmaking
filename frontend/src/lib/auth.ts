const ACCESS_TOKEN_KEY = 'unilink_access_token';
const REFRESH_TOKEN_KEY = 'unilink_refresh_token';
const USER_KEY = 'unilink_user';

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isStudentVerified: boolean;
  profile?: {
    avatarUrl?: string | null;
    department?: { name: string; code: string };
    faculty?: { name: string };
    academicLevel?: { levelNumber: number; label: string };
    university?: { name: string; shortName: string };
    bio?: string | null;
    idealPartner?: string | null;
    relationshipIntention?: string;
    skills?: string[];
  };
}

export function saveAuthSession(accessToken: string, refreshToken: string, user: StoredUser) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

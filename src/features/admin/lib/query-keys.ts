import type { AdminUserKind } from '../api/users.api';

export const adminUsersKey = (kind: AdminUserKind) => ['admin', 'users', kind] as const;
export const adminTicketsKey = ['admin', 'support', 'tickets'] as const;

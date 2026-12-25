import { api, apiPatch } from './client';
import type { AdminUser, OrganizerDecision, OrganizerRequestInfo, Role } from '@/types/api';

/** Jen správce. Výchozí jsou čekající žádosti. */
export const getOrganizerRequests = () =>
  api<OrganizerRequestInfo[]>('/users/organizer-requests?status=pending');

export const decideOrganizerRequest = (
  id: string,
  decision: OrganizerDecision,
  rejectionReason?: string,
) =>
  apiPatch<OrganizerRequestInfo>(`/users/${id}/organizer-request`, {
    decision,
    ...(decision === 'rejected' && rejectionReason ? { rejectionReason } : {}),
  });

/** Jen správce. Odebrání role organizátora – z uživatele se stane návštěvník a může o roli znovu požádat. */
export const removeOrganizerRole = (id: string) =>
  apiPatch<{ id: string; username: string; role: Role; active: boolean }>(`/users/${id}/role`, {
    role: 'visitor',
  });

/** Jen správce. Seznam všech uživatelů (bez hesel). */
export const getUsers = () => api<AdminUser[]>('/users');

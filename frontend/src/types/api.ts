// Typy podle backendu (backend/src/models, controllers).
// Pozor: Mongoose dokumenty (event, performer, tag) mají `_id`, uživatel z auth/users má `id`.

export type Role = 'visitor' | 'organizer' | 'admin';

export interface User {
  id: string;
  username: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  role: Role;
  authProvider: 'local' | 'google';
}

/** Odpověď POST /api/auth/login i POST /api/auth/google */
export interface AuthResponse {
  token: string;
  user: User;
}

export type OrganizerRequestStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface OrganizerRequest {
  status: OrganizerRequestStatus;
  message?: string;
  requestedAt?: string;
  decidedAt?: string;
  rejectionReason?: string;
}

/** Odpověď GET/POST /api/users/me/organizer-request a položka GET /api/users/organizer-requests */
export interface OrganizerRequestInfo {
  id: string;
  username: string;
  role: Role;
  organizerRequest: OrganizerRequest;
}

export type OrganizerDecision = 'approved' | 'rejected';

export type TagType = 'event' | 'performer' | 'merchant' | 'general';

export interface ApiTag {
  _id: string;
  name: string;
  color: string;
  type: TagType;
}

export interface ApiPerformer {
  _id: string;
  name: string;
  bio: string;
  imageUrl?: string;
  published: boolean;
}

export type EventStatus = 'draft' | 'published';

/** Tělo POST /api/events (volitelně i /api/admin/events) */
export interface EventInput {
  title: string;
  description: string;
  day: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string; // volný text, backend nemá model míst
  status: EventStatus;
  performerIds: string[];
  tagIds: string[];
}

/** Tělo POST /api/performers */
export interface PerformerInput {
  name: string;
  bio: string;
  imageUrl?: string;
  tagIds: string[];
  published: boolean;
}

/** Tělo POST /api/merchants */
export interface MerchantInput {
  name: string;
  description: string;
  website?: string;
  imageUrl?: string;
  tagIds: string[];
  published: boolean;
}
export interface ApiEvent extends Omit<EventInput, 'performerIds' | 'tagIds' | 'status'> {
  _id: string;
  status: 'draft' | 'published' | 'cancelled';
  /** Vyplněno jen u zrušené akce. */
  cancellationReason?: string;
  performerIds: ApiPerformer[];
  tagIds: ApiTag[];
}

export interface ApiMerchant {
  _id: string;
  name: string;
  description: string;
  website?: string;
  imageUrl?: string;
  tagIds?: ApiTag[];
  published: boolean;
}

export interface NewsInput {
  title: string;
  content: string;
  status: 'draft' | 'published' | 'withdrawn';
  /** Akce, na kterou aktualita odkazuje; prázdný řetězec / null = žádná. */
  eventId?: string | null;
}

export interface ApiNews extends Omit<NewsInput, 'status'> {
  _id: string;
  /** withdrawn = zrušené zveřejnění (US6), návštěvník aktualitu nevidí. */
  status: NewsInput['status'];
  /** Akce, na kterou aktualita odkazuje (proklik na detail akce). */
  eventId?: string | null;
  source?: 'manual' | 'auto';
  publishedAt?: string | null;
  withdrawnAt?: string | null;
  createdAt: string;
}

export interface ApiPerformer {
  _id: string;
  name: string;
  bio: string;
  imageUrl?: string;
  tagIds?: ApiTag[];
  published: boolean;
}
/** Záznam auditního logu – GET /api/audit (jen správce). */
export interface AuditEntry {
  _id: string;
  actorId: string;
  actorRole: Role;
  /** Kód události ve tvaru <entita>.<akce>, např. event.updated */
  action: string;
  entityType: string;
  entityId: string;
  changedFields: string[];
  occurredAt: string;
}

/** Uživatel z GET /api/users (jen správce) – Mongoose dokument, proto `_id`. */
export interface AdminUser {
  _id: string;
  username: string;
  name?: string;
  email?: string;
  role: Role;
}

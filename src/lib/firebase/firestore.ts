import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  type DocumentReference,
} from 'firebase/firestore';
import { db } from './client';
import type { User } from './auth';
import type { TrackerState, UserProfile } from '@/types';
import { MAX_DISPLAY_NAME } from '@/config/limits';
import { cleanText } from '@/lib/sanitize';
import { emptyState, normalizeState } from '@/lib/tracker-state';

// Matches the size checks in firestore.rules, so a long Google profile can't block sign-in.
const MAX_PHOTO_URL = 2048;

// ── Document references ─────────────────────────────────────────────────────
export function userProfileRef(uid: string): DocumentReference {
  return doc(db, 'users', uid);
}

export function trackerStateRef(uid: string): DocumentReference {
  return doc(db, 'users', uid, 'tracker', 'state');
}

// ── Profile ─────────────────────────────────────────────────────────────────
/** Reads the profile document once. Returns null if it doesn't exist yet. */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(userProfileRef(uid));
  return snap.exists() ? ({ uid, ...snap.data() } as UserProfile) : null;
}

/**
 * Creates the profile document on first sign-in if it's missing. Idempotent,
 * so it's safe to call after every login. Returns nothing; the live
 * subscription in the AuthProvider picks up the change. The provider's name
 * is cleaned and capped first (Google names can be long or carry odd characters).
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const ref = userProfileRef(user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;

  const photoURL = user.photoURL && user.photoURL.length <= MAX_PHOTO_URL ? user.photoURL : null;
  await setDoc(ref, {
    email: user.email ?? '',
    displayName: cleanText(user.displayName ?? '', MAX_DISPLAY_NAME) || null,
    photoURL,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** Merges fields into the profile document. */
export async function updateUserProfile(
  uid: string,
  data: Partial<Pick<UserProfile, 'displayName' | 'photoURL' | 'email' | 'appearance'>>,
): Promise<void> {
  await setDoc(
    userProfileRef(uid),
    { ...data, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

// ── Tracker state ─────────────────────────────────────────────────────────────

/** Reads the tracker state once. Returns null when nothing is saved yet. */
export async function getTrackerState(
  uid: string,
): Promise<TrackerState | null> {
  const snap = await getDoc(trackerStateRef(uid));
  if (!snap.exists()) return null;
  return normalizeState(snap.data());
}

/**
 * Writes the tracker state. Accepts a partial so callers can persist only some
 * fields (e.g. just the autosave flag while leaving the arrays untouched when
 * autosave is off) — the write is a merge, so omitted fields are preserved.
 */
export async function writeTrackerState(
  uid: string,
  state: Partial<TrackerState>,
): Promise<void> {
  await setDoc(
    trackerStateRef(uid),
    { ...state, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export interface SnapshotMeta {
  /** True when this snapshot reflects this client's own un-acknowledged write
   *  (latency compensation) — i.e. an echo of a local change, not a remote one. */
  hasPendingWrites: boolean;
}

/**
 * Live subscription to the tracker state. Invokes `callback` with the current
 * state (or the empty default when no document exists yet) plus the snapshot
 * metadata, so callers can distinguish remote changes from the echo of their
 * own local writes.
 */
export function subscribeTrackerState(
  uid: string,
  callback: (state: TrackerState, meta: SnapshotMeta) => void,
  onError?: (err: Error) => void,
): () => void {
  return onSnapshot(
    trackerStateRef(uid),
    (snap) => {
      const meta: SnapshotMeta = {
        hasPendingWrites: snap.metadata.hasPendingWrites,
      };
      if (!snap.exists()) {
        callback(emptyState(), meta);
        return;
      }
      callback(normalizeState(snap.data()), meta);
    },
    (err) => {
      console.error('[firestore] tracker snapshot error:', err);
      onError?.(err);
    },
  );
}

/** Shared types for the insertion engine. */

export interface RemovalWindow {
  /** Characters before the caret where removal starts (inclusive). */
  startBack: number;
  /** Characters before the caret where removal ends (exclusive of kept tail). */
  endBack: number;
}

export interface InsertionPayload {
  format: 'plain' | 'rich';
  plainText: string;
  /** Sanitized HTML (may contain the cursor marker span) for rich insertion. */
  html?: string;
  /** Caret offset within the resolved plain text. */
  cursorOffset: number;
}

export interface InsertionResult {
  ok: boolean;
  usedRichText: boolean;
  fellBackToPlain: boolean;
  message?: string;
}

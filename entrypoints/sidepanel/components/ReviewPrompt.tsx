import { useState } from 'react';
import { openStoreReview, setReviewState, submitReview } from '@/src/review/review';

/** One-time star-rating prompt shown in the side panel once the usage threshold is met. */
export function ReviewPrompt({ onClose }: { onClose: () => void }) {
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [low, setLow] = useState(false);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const dismiss = () => {
    void setReviewState('dismissed');
    onClose();
  };

  const pick = (value: number) => {
    setStars(value);
    if (value >= 4) {
      void setReviewState('done');
      openStoreReview();
      onClose();
    } else {
      setLow(true);
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      await submitReview(stars, comment.trim());
    } catch {
      /* best-effort */
    }
    await setReviewState('done');
    setSubmitting(false);
    setDone(true);
    setTimeout(onClose, 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(2,6,23,0.5)' }}
      onClick={(e) => { if (e.currentTarget === e.target) dismiss(); }}
    >
      <div className="w-[min(100%,340px)] rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-2xl dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
        <div className="mb-3 flex items-start justify-between gap-3">
          <p className="m-0 font-semibold">
            {low ? 'What could we improve?' : 'Enjoying SlashText? Rate your experience'}
          </p>
          <button type="button" aria-label="Dismiss" onClick={dismiss} className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200">✕</button>
        </div>
        {done ? (
          <p className="m-0 font-semibold text-emerald-600 dark:text-emerald-400">Thanks for helping us improve! 🙌</p>
        ) : (
          <>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-label={`${v} star${v > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHover(v)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => pick(v)}
                  style={{ fontSize: 30, lineHeight: 1, color: (hover || stars) >= v ? '#fbbf24' : '#cbd0dc' }}
                  className="cursor-pointer border-0 bg-transparent p-0.5"
                >
                  ★
                </button>
              ))}
            </div>
            {low && (
              <div className="mt-3">
                <textarea
                  value={comment}
                  maxLength={2000}
                  placeholder="Tell us how we can improve…"
                  onChange={(e) => setComment(e.currentTarget.value)}
                  className="min-h-16 w-full resize-y rounded-lg border border-neutral-300 bg-white p-2 text-sm text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={dismiss} disabled={submitting} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-600">Cancel</button>
                  <button type="button" onClick={() => void submit()} disabled={submitting} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
                    {submitting ? 'Sending…' : 'Send feedback'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

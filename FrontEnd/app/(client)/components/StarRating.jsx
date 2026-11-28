'use client';

const RATING_LABELS = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

export function getRatingLabel(rating) {
  return RATING_LABELS[Math.round(Number(rating) || 0)] || '';
}

export default function StarRating({
  value = 0,
  onChange = null,
  size = 18,
  readOnly = false,
  showValue = false,
}) {
  const interactive = !readOnly && typeof onChange === 'function';
  const rounded = Math.round(Number(value) || 0);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: interactive ? '6px' : '2px',
        verticalAlign: 'middle',
      }}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= rounded;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onChange(star)}
            aria-label={`${star} sao`}
            style={{
              background: 'none',
              border: 'none',
              padding: interactive ? '2px' : 0,
              margin: 0,
              cursor: interactive ? 'pointer' : 'default',
              fontSize: `${size}px`,
              lineHeight: 1,
              color: filled ? '#f59e0b' : '#cbd5e1',
              transition: interactive ? 'transform 0.15s ease' : undefined,
            }}
          >
            ★
          </button>
        );
      })}
      {showValue && (
        <span
          style={{
            marginLeft: '6px',
            fontSize: `${Math.max(12, Math.round(size * 0.78))}px`,
            fontWeight: 700,
            color: '#0f172a',
          }}
        >
          {Number(value || 0).toFixed(1)}
        </span>
      )}
    </span>
  );
}

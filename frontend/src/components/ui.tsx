// Small shared pieces, ported from the Go templates' design-system components.
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { reviewerBadge, reviewerLabel, shortDate, summarize, thumb, type Evidence, type Meal, type Restaurant, type RatingSummary, type Review } from "../lib/data";
import { usePhotoUrl } from "../lib/photos";
import { useStore } from "../lib/store";

const svg = (children: ReactNode, size = 20) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
);
export const Icons = {
  check: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />, 16),
  conflict: svg(<><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.01" /></>, 16),
  unknown: svg(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01" /></>, 16),
  clock: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, 16),
  group: svg(<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 5.5 2.2 5.5 5.5" /></>, 16),
  // Plain clipboard, no checkmark: a check would contradict "Reports disagree".
  clipboard: svg(<><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" /></>, 26),
  dashboard: svg(<><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>, 24),
  search: svg(<><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /></>, 24),
  bookmark: svg(<path d="M6 3h12v18l-6-4-6 4z" />, 24),
  profile: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>, 24),
  back: svg(<path d="M15 5l-7 7 7 7" />, 24),
  save: svg(<path d="M6 3h12v18l-6-4-6 4z" />, 18),
  saved: <svg className="icon icon-filled" width={18} height={18} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>,
  camera: svg(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>, 18),
  pencil: svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>, 18),
  thumbsUp: svg(<><path d="M7 11v9H4v-9z" /><path d="M7 11l4-7c1.5 0 2.5 1 2.5 2.5V10h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.3 20H7" /></>, 18),
  search20: svg(<><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" /></>, 20),
};

// The bar at the top of a page you got to from somewhere else: Back, and the
// page's name. Back returns the way you came; with no history it goes to fallback.
export function ScreenHeader({ title, fallback }: { title: string; fallback: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  // "default" means this is the first page of the visit, so there's no Back.
  return (
    <header className="screen-header">
      <button type="button" className="screen-back" aria-label="Back" onClick={() => (location.key === "default" ? navigate(fallback) : navigate(-1))}>
        {Icons.back}
      </button>
      <span className="screen-header-title" aria-hidden="true">{title}</span>
    </header>
  );
}

export function Stars({ value, label }: { value: number; label: string }) {
  // Half-star steps only (design system).
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`star ${rounded >= n ? "star-full" : rounded >= n - 0.5 ? "star-half" : "star-empty"}`} />
      ))}
    </span>
  );
}

// Never a bare or blank rating: an empty spot always says why.
export function Rating({ summary }: { summary: RatingSummary }) {
  if (!summary.ratingCount) {
    return <span className="rating-none">{summary.reviewCount ? "No ratings yet" : "No reviews yet"}</span>;
  }
  const number = summary.average.toFixed(1);
  return (
    <span className="rating">
      <Stars value={summary.average} label={`${number} out of 5 stars`} />
      <span className="rating-num">{number}</span>
      <span className="rating-count">· {summary.ratingCount} {summary.ratingCount === 1 ? "rating" : "ratings"}</span>
    </span>
  );
}

export function GFBadge({ meal }: { meal: Meal }) {
  if (meal.gfStatus === "cross_contact") return <span className="badge badge-conflict">{Icons.conflict}Cross-contact risk</span>;
  return <span className="badge badge-confirmed">{Icons.check}GF option</span>;
}

export function EvidenceIcon({ level }: { level: Evidence }) {
  return level === "confirmed" ? Icons.check : level === "conflict" ? Icons.conflict : Icons.clock;
}

export function GroupsLabel({ restaurant }: { restaurant: Restaurant }) {
  if (!restaurant.goodForGroups) return null;
  return <span className="groups-label">{Icons.group}Good for mixed groups</span>;
}

const PLACEHOLDER = "/images/meals/placeholder.svg";

// A missing or broken image falls back to the placeholder, so layouts hold.
export function Img({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      className={className} src={src || PLACEHOLDER} alt={alt} loading="lazy"
      onError={(e) => { if (!e.currentTarget.src.endsWith(PLACEHOLDER)) e.currentTarget.src = PLACEHOLDER; }}
    />
  );
}

// A bottom sheet on the native <dialog>: the browser traps focus, closes on
// Esc and hands focus back to the button that opened it.
export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean; onClose(): void; title: string; children: ReactNode; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} className="sheet" aria-label={title} onClose={onClose}
      // A click whose target is the dialog itself landed on the scrim.
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="sheet-inner">
        <div className="sheet-head">
          <h2 className="section-header">{title}</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="sheet-body">{open && children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </dialog>
  );
}

// A yes/no check before anything is removed. "No" is the safe choice, so it's first.
export function Confirm({ open, title, message, confirmLabel, onConfirm, onCancel }: {
  open: boolean; title: string; message: string; confirmLabel: string; onConfirm(): void; onCancel(): void;
}) {
  return (
    <Sheet
      open={open} onClose={onCancel} title={title}
      footer={
        <div className="confirm-actions">
          <button type="button" className="button-secondary" onClick={onCancel}>No, keep it</button>
          <button type="button" className="button" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      }
    >
      <p>{message}</p>
    </Sheet>
  );
}

export function MealRow({ meal, foodReviews, restaurantName }: { meal: Meal; foodReviews: Review[]; restaurantName?: string }) {
  return (
    <Link className="meal-row" to={`/meals/${meal.id}`}>
      <Img className="meal-thumb" src={thumb(meal.photo)} alt={meal.name} />
      <span className="meal-row-body">
        <span className="meal-row-name">{meal.name}</span>
        {restaurantName && <span className="meta">{restaurantName}</span>}
        <Rating summary={summarize(foodReviews)} />
        {/* Lists hold GF meals, so only the exception gets a label. */}
        {meal.gfStatus !== "gf" && <GFBadge meal={meal} />}
      </span>
      <span className="chevron" aria-hidden="true">›</span>
    </Link>
  );
}

// Earned badges, shown wherever they're mentioned so they always look the same.
export function BadgeChip({ label, locked = false }: { label: string; locked?: boolean }) {
  return <span className={`badge-chip${locked ? " is-locked" : ""}`}><span aria-hidden="true">{locked ? "○" : "★"}</span> {label}</span>;
}

// A photo from one of this diner's own reviews. Nothing shows while it loads,
// or if this browser no longer has it.
export function ReviewPhoto({ review }: { review: Review }) {
  const url = usePhotoUrl(review.hasPhoto ? review.id : undefined);
  if (!url) return null;
  return <img className="review-photo" src={url} alt={`Photo from ${review.author}'s review`} />;
}

export function ReviewItem({ review, onEdit }: { review: Review; onEdit?(): void }) {
  const tag = reviewerLabel(review.reviewerType);
  const badge = reviewerBadge(useStore().reviewCountFor(review));
  return (
    <li className="review" data-clarity-mask="true">
      <span className="avatar" aria-hidden="true">{review.author.charAt(0).toUpperCase()}</span>
      <div>
        <p className="review-meta"><strong>{review.author}</strong>{tag && <span className="reviewer-tag">{tag}</span>}{badge && <BadgeChip label={badge.label} />}</p>
        <p className="review-sub">
          {review.rating > 0 && <Stars value={review.rating} label={`Food: ${review.rating} out of 5 stars`} />}
          <time dateTime={review.createdAt}>{shortDate(review.createdAt, true)}</time>
          {review.editedAt && <span>· Edited</span>}
        </p>
        <p className="review-body">{review.body}</p>
        <ReviewPhoto review={review} />
        {onEdit && (
          <button type="button" className="text-action" onClick={onEdit}>
            {Icons.pencil}Edit your review
          </button>
        )}
      </div>
    </li>
  );
}

// Shared hook: every meal's reviews for a restaurant's rating.
export function useRestaurantSummary(mealIds: number[]): RatingSummary {
  const { reviewsFor } = useStore();
  return summarize(mealIds.flatMap((id) => reviewsFor(id)));
}

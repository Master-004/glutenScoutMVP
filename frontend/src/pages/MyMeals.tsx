import { useState } from "react";
import { Link } from "react-router-dom";
import { EditReviewSheet } from "../components/ReviewForm";
import { RestaurantRow } from "../components/RestaurantRow";
import { Confirm, Icons, Img, Rating, ReviewPhoto, Stars } from "../components/ui";
import { getMeal, getRestaurant, search, shortDate, summarize, thumb, type Review } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { useStore } from "../lib/store";

type Pending = { kind: "meal" | "place" | "review"; id: number; name: string };

const CONFIRM = {
  meal: { title: "Remove saved meal?", confirmLabel: "Yes, remove", message: (n: string) => `${n} will come off your saved meals.` },
  place: { title: "Remove saved place?", confirmLabel: "Yes, remove", message: (n: string) => `${n} will come off your saved places.` },
  review: { title: "Delete your review?", confirmLabel: "Yes, delete", message: (n: string) => `Your review of ${n} and its photo will be deleted. This can't be undone.` },
};

// Everything that's yours in one tab: meals and places you saved, and the
// reviews you wrote. Testers couldn't find saved places when they lived
// under a Saved tab that only held restaurants.
export function MyMeals() {
  const { savedMeals, savedRestaurants, myReviews, toggleSavedMeal, toggleSaved, deleteReview, reviewsFor } = useStore();
  const [pending, setPending] = useState<Pending | null>(null);
  const [removed, setRemoved] = useState<Pending | null>(null);
  const [editing, setEditing] = useState<Review | null>(null);
  const [edited, setEdited] = useState(false);

  const meals = savedMeals.map(getMeal).filter((m) => m !== undefined);
  const places = savedRestaurants.map(getRestaurant).filter((r) => r !== undefined);
  const reviews = [...myReviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function confirmRemove() {
    if (!pending) return;
    if (pending.kind === "meal") toggleSavedMeal(pending.id);
    if (pending.kind === "place") toggleSaved(pending.id);
    if (pending.kind === "review") deleteReview(pending.id);
    trackEvent(`${pending.kind}_removed`);
    setRemoved(pending);
    setEdited(false);
    setPending(null);
  }
  function undo() {
    if (removed?.kind === "meal") toggleSavedMeal(removed.id);
    if (removed?.kind === "place") toggleSaved(removed.id);
    setRemoved(null);
  }

  return (
    <>
      <h1 className="page-title">My Meals</h1>
      {edited && <p className="form-success" role="status">✓ Your changes were saved.</p>}
      {removed && (
        <p className="form-success" role="status">
          {removed.kind === "review" ? "Review deleted." : `Removed ${removed.name}.`}
          {removed.kind !== "review" && <> <button type="button" className="link-button" onClick={undo}>Undo</button></>}
        </p>
      )}

      <section aria-labelledby="saved-meals-heading" className="my-section">
        <h2 id="saved-meals-heading" className="section-header">Saved meals ({meals.length})</h2>
        {meals.length ? (
          <ul className="meal-grid">
            {meals.map((m) => (
              <li key={m.id} className="meal-card">
                <Link to={`/meals/${m.id}`} className="meal-card-link">
                  <Img className="meal-card-img" src={thumb(m.photo)} alt="" />
                  <span className="meal-card-name">{m.name}</span>
                  <span className="meta">{getRestaurant(m.restaurantId)?.name}</span>
                  <Rating summary={summarize(reviewsFor(m.id))} />
                </Link>
                <button type="button" className="link-button remove-button" onClick={() => setPending({ kind: "meal", id: m.id, name: m.name })}>
                  Remove<span className="visually-hidden"> {m.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p>No saved meals yet. Tap <strong>Save</strong> on a meal you want to come back to.</p>
            <Link className="button-secondary" to="/search">Find meals to save</Link>
          </div>
        )}
      </section>

      <section aria-labelledby="saved-places-heading" className="my-section">
        <h2 id="saved-places-heading" className="section-header">Saved places ({places.length})</h2>
        {places.length ? (
          <ul className="row-list">
            {places.map((r) => (
              <li key={r.id} className="saved-item">
                <RestaurantRow result={search({ cityId: r.cityId }).find((x) => x.restaurant.id === r.id)!} />
                <button type="button" className="link-button remove-button" onClick={() => setPending({ kind: "place", id: r.id, name: r.name })}>
                  Remove<span className="visually-hidden"> {r.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p>No saved places yet. Tap <strong>Save</strong> on a restaurant to keep it here.</p>
            <Link className="button-secondary" to="/search">Find a place</Link>
          </div>
        )}
      </section>

      <section aria-labelledby="my-reviews-heading" className="my-section">
        <h2 id="my-reviews-heading" className="section-header">My reviews ({reviews.length})</h2>
        {reviews.length ? (
          <ul className="my-review-list">
            {reviews.map((r) => (
              <MyReview key={r.id} review={r} onEdit={() => setEditing(r)} onDelete={(name) => setPending({ kind: "review", id: r.id, name })} />
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p>You haven't reviewed a meal yet. Open a meal you've eaten and tap <strong>Write a review</strong>.</p>
            <Link className="button-secondary" to="/search">Find a meal to review</Link>
          </div>
        )}
      </section>

      <Confirm
        open={pending !== null}
        title={pending ? CONFIRM[pending.kind].title : ""}
        message={pending ? CONFIRM[pending.kind].message(pending.name) : ""}
        confirmLabel={pending ? CONFIRM[pending.kind].confirmLabel : ""}
        onConfirm={confirmRemove}
        onCancel={() => setPending(null)}
      />
      <EditReviewSheet review={editing} onClose={() => setEditing(null)} onSaved={() => { setRemoved(null); setEdited(true); }} />
    </>
  );
}

function MyReview({ review, onEdit, onDelete }: { review: Review; onEdit(): void; onDelete(mealName: string): void }) {
  const meal = getMeal(review.mealId);
  const restaurant = meal && getRestaurant(meal.restaurantId);
  const name = meal?.name ?? "this meal";
  return (
    <li className="my-review" data-clarity-mask="true">
      <p className="my-review-title">
        {meal ? <Link to={`/meals/${meal.id}`}>{meal.name}</Link> : name}
        {restaurant && <span className="meta"> at {restaurant.name}</span>}
      </p>
      <p className="review-sub">
        {review.rating > 0 && <Stars value={review.rating} label={`Food: ${review.rating} out of 5 stars`} />}
        <time dateTime={review.createdAt}>{shortDate(review.createdAt, true)}</time>
        {review.editedAt && <span>· Edited</span>}
      </p>
      <p className="review-body">{review.body}</p>
      <ReviewPhoto review={review} />
      <div className="my-review-actions">
        <button type="button" className="text-action" onClick={onEdit}>
          {Icons.pencil}Edit<span className="visually-hidden"> your review of {name}</span>
        </button>
        <button type="button" className="link-button remove-button" onClick={() => onDelete(name)}>
          Delete review<span className="visually-hidden"> of {name}</span>
        </button>
      </div>
    </li>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EditReviewSheet, ReviewForm } from "../components/ReviewForm";
import { BadgeChip, GFBadge, Icons, Img, Rating, ReviewItem, ScreenHeader, Sheet } from "../components/ui";
import { badgeEarnedAt, getMeal, getRestaurant, type Meal as MealType, type Review, summarize } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { usePhotoUrl } from "../lib/photos";
import { useStore } from "../lib/store";
import { NotFound } from "./NotFound";

// The diner's own photo when they've added one, otherwise the example image.
// Meal photos come from diners, so adding one means writing a review.
function MealHero({ meal, photoReviewId, onAdd }: { meal: MealType; photoReviewId?: number; onAdd(): void }) {
  const mine = usePhotoUrl(photoReviewId);
  return (
    <div className="hero">
      {mine
        ? <img className="hero-img" src={mine} alt={`Your photo of ${meal.name}`} data-clarity-mask="true" />
        : <Img className="hero-img" src={meal.photo} alt={`Example image of ${meal.name}`} />}
      <span className="hero-pill hero-pill-left">{mine ? "Your photo · only you can see it" : "Example image"}</span>
      {!mine && <button type="button" className="hero-pill hero-pill-button" onClick={onAdd}>{Icons.camera}Add a photo</button>}
    </div>
  );
}

export function Meal() {
  const { id } = useParams();
  const { reviewsFor, addReview, upvotedMeals, toggleUpvote, savedMeals, toggleSavedMeal, myReviews } = useStore();
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<Review | null>(null);
  const [message, setMessage] = useState<"posted" | "edited" | null>(null);
  const [earned, setEarned] = useState<string | null>(null);
  const meal = getMeal(Number(id));
  // Reaching a meal is the task testers are timed on.
  useEffect(() => { if (meal) trackEvent("meal_opened"); }, [meal]);
  const restaurant = meal && getRestaurant(meal.restaurantId);
  if (!meal || !restaurant) return <NotFound />;

  const reviews = reviewsFor(meal.id);
  const isMine = (r: Review) => myReviews.some((m) => m.id === r.id);
  // The newest photo this diner added for this meal leads the page.
  const myPhotoReview = reviews.find((r) => r.hasPhoto && isMine(r));
  const upvoted = upvotedMeals.includes(meal.id);
  const saved = savedMeals.includes(meal.id);

  return (
    <>
      <ScreenHeader title={meal.name} fallback={`/restaurants/${restaurant.id}`} />
      <MealHero meal={meal} photoReviewId={myPhotoReview?.id} onAdd={() => setWriting(true)} />
      <section className="detail-head">
        <h1 className="identity-title">{meal.name}</h1>
        <p className="meta"><Link to={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link> · {restaurant.cuisine}</p>
        <Rating summary={summarize(reviews)} />
        {reviews.some((r) => r.rating > 0) && <p className="hint">Stars rate the food, not gluten safety.</p>}
        <p className="meal-badge"><GFBadge meal={meal} /></p>
        {meal.description && <p className="meal-description">{meal.description}</p>}
        {meal.gfNote && <p className="gf-note">{meal.gfNote}</p>}
        <div className="action-row">
          <button
            type="button" className="action-button meal-save" aria-pressed={saved}
            onClick={() => { if (!saved) trackEvent("meal_saved"); toggleSavedMeal(meal.id); }}
          >
            {saved ? Icons.saved : Icons.save}{saved ? "Saved" : "Save"}
          </button>
          {/* Copy rule: an upvote means it went well for one diner, not "safe". */}
          <button type="button" className="action-button" aria-pressed={upvoted} onClick={() => toggleUpvote(meal.id)}>
            {Icons.thumbsUp}Would order again
          </button>
        </div>
      </section>

      <section id="reviews" className="block" aria-labelledby="reviews-heading">
        <div className="section-head">
          <h2 id="reviews-heading" className="section-header">Reviews ({reviews.length})</h2>
          <button type="button" className="button" onClick={() => setWriting(true)}>Write a review</button>
        </div>
        {message && (
          <p className="form-success" role="status">
            {message === "posted" ? "✓ Thanks! Your review was posted." : "✓ Your changes were saved."}
            {message === "posted" && earned && <> Badge earned: <BadgeChip label={earned} /> <Link to="/profile">See your badges</Link></>}
          </p>
        )}
        {reviews.length ? (
          <ol className="review-list">
            {reviews.map((r) => <ReviewItem key={r.id} review={r} onEdit={isMine(r) ? () => setEditing(r) : undefined} />)}
          </ol>
        ) : (
          <p className="empty">No reviews yet. Be the first to share how it went.</p>
        )}
      </section>

      <Sheet open={writing} onClose={() => setWriting(false)} title="Write a review">
        <ReviewForm
          onSubmit={(input, photo) => {
            if (photo) trackEvent("review_photo_added");
            addReview(meal.id, { ...input, photo: photo ?? undefined });
            trackEvent("review_posted");
            setWriting(false);
            setMessage("posted");
            // The reward for reviewing: a badge that stays, instead of a video.
            setEarned(badgeEarnedAt(myReviews.length + 1)?.label ?? null);
          }}
        />
      </Sheet>
      <EditReviewSheet review={editing} onClose={() => setEditing(null)} onSaved={() => setMessage("edited")} />
    </>
  );
}

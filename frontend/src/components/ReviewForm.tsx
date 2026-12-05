// The review form, for writing a review and for changing one you wrote.
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { getMeal, REVIEWER_TYPES, reviewerLabel, validateReview, type Review, type ReviewErrors, type ReviewInput } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { resizePhoto, usePhotoUrl } from "../lib/photos";
import { useStore } from "../lib/store";
import { Sheet } from "./ui";

// What happened to the photo: undefined = left alone, null = none, Blob = a new one.
export type PhotoChoice = Blob | null | undefined;

// A photo picked for a review: shrunk on the phone, shown before posting.
function PhotoField({ current, choice, onChange }: { current?: string; choice: PhotoChoice; onChange(photo: Blob | null): void }) {
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<string>();
  // Release the preview's temporary address when the form closes.
  const latest = useRef<string | undefined>(undefined);
  useEffect(() => () => { if (latest.current) URL.revokeObjectURL(latest.current); }, []);

  function show(photo: Blob | null) {
    if (latest.current) URL.revokeObjectURL(latest.current);
    latest.current = photo ? URL.createObjectURL(photo) : undefined;
    setPicked(latest.current);
    onChange(photo);
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still works
    if (!file) return;
    try {
      show(await resizePhoto(file));
      setError("");
    } catch {
      setError("That file couldn't be used. Try a JPG or PNG photo.");
    }
  }

  const preview = choice === undefined ? current : choice ? picked : undefined;
  return (
    <div className="field">
      <span className="field-label">Photo <span className="optional">(optional)</span></span>
      {preview ? (
        <div className="photo-preview">
          <img src={preview} alt="The photo you picked" />
          <div className="photo-preview-actions">
            <label className="link-button photo-replace">
              Change photo
              <input type="file" accept="image/*" className="visually-hidden" onChange={pick} />
            </label>
            <button type="button" className="link-button" onClick={() => show(null)}>Remove photo</button>
          </div>
        </div>
      ) : (
        <label className="button-secondary photo-pick">
          Add a photo of the meal
          <input type="file" accept="image/*" className="visually-hidden" onChange={pick} />
        </label>
      )}
      <p className="hint">Only you can see it. It stays on this phone.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function ReviewForm({ initial, onSubmit }: { initial?: Review; onSubmit(input: ReviewInput, photo: PhotoChoice): void }) {
  const [author, setAuthor] = useState(initial && initial.author !== "Anonymous" ? initial.author : "");
  // Filled in from the start screen, so people aren't asked every time.
  const chosenAtStart = useStore().reviewerType;
  const saved = initial?.reviewerType ?? chosenAtStart;
  const [reviewerType, setReviewerType] = useState(saved ?? "");
  const [choosing, setChoosing] = useState(!saved);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [body, setBody] = useState(initial?.body ?? "");
  const [photo, setPhoto] = useState<PhotoChoice>(undefined);
  const [errors, setErrors] = useState<ReviewErrors>({});
  const current = usePhotoUrl(initial?.hasPhoto ? initial.id : undefined);

  function submit(e: FormEvent) {
    e.preventDefault();
    const input = { author, reviewerType, rating, body };
    const found = validateReview(input);
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(input, photo);
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate data-clarity-mask="true">
      <div className="field">
        <label htmlFor="author">Display name <span className="optional">(optional)</span></label>
        <input id="author" maxLength={40} placeholder="Anonymous" value={author} onChange={(e) => setAuthor(e.target.value)} />
      </div>
      {choosing ? (
        <fieldset className="field">
          <legend>Which describes you?</legend>
          <div className="choices">
            {REVIEWER_TYPES.map((t) => (
              <label key={t.value} className="choice">
                <input type="radio" name="reviewerType" value={t.value} checked={reviewerType === t.value} onChange={() => setReviewerType(t.value)} />
                <span>{t.label}</span>
              </label>
            ))}
          </div>
          {errors.reviewerType && <p className="field-error" role="alert">{errors.reviewerType}</p>}
        </fieldset>
      ) : (
        <p className="reviewing-as">
          <span>Reviewing as <strong>{reviewerLabel(reviewerType)}</strong></span>
          <button type="button" className="link-button" onClick={() => setChoosing(true)}>Change</button>
        </p>
      )}
      {reviewerType !== "restaurant" && (
      <fieldset className="field">
        <legend>Food rating</legend>
        <div className="choices">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="choice">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
              <span><span aria-hidden="true">★</span> {n}<span className="visually-hidden"> {n === 1 ? "star" : "stars"}</span></span>
            </label>
          ))}
        </div>
        <p className="hint">Rate the food, not gluten safety.</p>
        {errors.rating && <p className="field-error" role="alert">{errors.rating}</p>}
      </fieldset>
      )}
      <div className="field">
        <label htmlFor="body">Your review</label>
        <textarea id="body" rows={4} placeholder="How did it go? Any tips for ordering?" value={body} onChange={(e) => setBody(e.target.value)} />
        {errors.body && <p className="field-error" role="alert">{errors.body}</p>}
      </div>
      <PhotoField current={current} choice={photo} onChange={setPhoto} />
      <button type="submit" className="button button-full">{initial ? "Save changes" : "Post review"}</button>
    </form>
  );
}

// Changing a review you wrote. Used from the meal page and from My Meals.
export function EditReviewSheet({ review, onClose, onSaved }: { review: Review | null; onClose(): void; onSaved?(): void }) {
  const { editReview } = useStore();
  const meal = review ? getMeal(review.mealId) : undefined;
  return (
    <Sheet open={review !== null} onClose={onClose} title={meal ? `Edit your review of ${meal.name}` : "Edit your review"}>
      {review && (
        <ReviewForm
          key={review.id}
          initial={review}
          onSubmit={(input, photo) => {
            editReview(review.id, input, photo);
            trackEvent("review_edited");
            onClose();
            onSaved?.();
          }}
        />
      )}
    </Sheet>
  );
}

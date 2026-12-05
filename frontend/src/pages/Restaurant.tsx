import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { SafetyButton, SafetySheet } from "../components/SafetySheet";
import { GroupsLabel, Icons, Img, MealRow, Rating, ScreenHeader, Sheet, useRestaurantSummary } from "../components/ui";
import { getRestaurant, mealsFor, photosFor, shortDate, thumb, type Meal, type Restaurant as R } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { useStore } from "../lib/store";
import { NotFound } from "./NotFound";

const PHOTO_GROUPS = [
  { kind: "restaurant", label: "Restaurant" },
  { kind: "prep", label: "Prep areas" },
  { kind: "menu", label: "Menus" },
] as const;

function PhotoSheet({ restaurant, open, onClose }: { restaurant: R; open: boolean; onClose(): void }) {
  const [comingSoon, setComingSoon] = useState(false);
  const photos = photosFor(restaurant.id);
  return (
    <Sheet open={open} onClose={onClose} title="Photos">
      <ul className="photo-groups">
        {PHOTO_GROUPS.map((g) => {
          const photo = photos.find((p) => p.kind === g.kind);
          return (
            <li key={g.kind}>
              <h3 className="photo-label">{g.label}</h3>
              {photo ? <Img src={thumb(photo.url)} alt={photo.alt} /> : <div className="photo-missing">No photo yet</div>}
              {/* Menus change, so a menu photo always says how old it is. */}
              {photo?.addedOn && <p className="photo-date">Added {shortDate(photo.addedOn)}</p>}
            </li>
          );
        })}
      </ul>
      <p className="meta">Example images for now, not real photos of this restaurant.</p>
      <button type="button" className="button-secondary" onClick={() => setComingSoon(true)}>Add a photo</button>
      {comingSoon && <p role="status" className="meta">Coming soon: you'll be able to add photos of the restaurant, prep areas and menus.</p>}
    </Sheet>
  );
}

function MealList({ meals }: { meals: Meal[] }) {
  const { reviewsFor } = useStore();
  return (
    <ul className="meal-list">
      {meals.map((m) => <li key={m.id}><MealRow meal={m} foodReviews={reviewsFor(m.id)} /></li>)}
    </ul>
  );
}

const NOUNS: Record<string, string> = { dessert: "desserts" };

export function Restaurant() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { savedRestaurants, toggleSaved } = useStore();
  const [sheet, setSheet] = useState<"safety" | "photos" | null>(null);
  const restaurant = getRestaurant(Number(id));
  const all = restaurant ? mealsFor(restaurant.id) : [];
  const summary = useRestaurantSummary(all.map((m) => m.id));
  if (!restaurant) return <NotFound />;

  const food = params.get("food");
  const meals = food ? all.filter((m) => m.foodType === food) : all;
  const gf = meals.filter((m) => m.gfStatus === "gf");
  const cross = meals.filter((m) => m.gfStatus === "cross_contact");
  const photo = photosFor(restaurant.id).find((p) => p.kind === "restaurant");
  const saved = savedRestaurants.includes(restaurant.id);

  function openPhotos() {
    trackEvent("photos_opened");
    setSheet("photos");
  }

  return (
    <>
      <ScreenHeader title={restaurant.name} fallback="/search" />
      <button type="button" className="hero hero-button" onClick={openPhotos} aria-label={`See photos of ${restaurant.name}`}>
        <Img className="hero-img" src={photo?.url ?? ""} alt="" />
        <span className="hero-pill">{Icons.camera}Photos</span>
      </button>
      <section className="detail-head">
        <h1 className="identity-title">{restaurant.name}</h1>
        <Rating summary={summary} />
        <p className="meta">{restaurant.cuisine} · {restaurant.address}</p>
        <GroupsLabel restaurant={restaurant} />
        <div className="action-row">
          <button type="button" className="action-button" aria-pressed={saved} onClick={() => { if (!saved) trackEvent("restaurant_saved"); toggleSaved(restaurant.id); }}>
            {saved ? Icons.saved : Icons.save}{saved ? "Saved" : "Save"}
          </button>
          <button type="button" className="action-button" onClick={openPhotos}>{Icons.camera}Photos</button>
        </div>
        {summary.reviewCount === 0 && <p className="empty-note">No reviews yet. Be the first to review a meal here.</p>}
      </section>

      <section className="block" aria-label="Kitchen safety">
        <SafetyButton restaurantId={restaurant.id} onClick={() => { trackEvent("safety_sheet_opened"); setSheet("safety"); }} />
      </section>
      <SafetySheet restaurant={restaurant} open={sheet === "safety"} onClose={() => setSheet(null)} />
      <PhotoSheet restaurant={restaurant} open={sheet === "photos"} onClose={() => setSheet(null)} />

      <section className="block" aria-labelledby="gf-heading">
        <h2 id="gf-heading" className="section-header">{food ? `Gluten-free ${NOUNS[food] ?? food}` : "Gluten-free options"}</h2>
        {food && (
          <p className="meta filter-note">
            Showing {NOUNS[food] ?? food} only. <button type="button" className="link-button" onClick={() => setParams({}, { replace: true })}>Show all meals</button>
          </p>
        )}
        {gf.length ? <MealList meals={gf} /> : <p className="empty">No gluten-free options listed here yet.</p>}
      </section>

      {cross.length > 0 && (
        <section className="block" aria-labelledby="cross-heading">
          <h2 id="cross-heading" className="section-header">Cross-contact risk</h2>
          <p className="meta">Made without gluten ingredients, but prepared with shared equipment. Ask before ordering.</p>
          <MealList meals={cross} />
        </section>
      )}

      {!food && all.length === 0 && <p className="empty"><Link to="/search">Back to search</Link></p>}
    </>
  );
}

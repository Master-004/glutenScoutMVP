import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CityPicker } from "../components/CityPicker";
import { RestaurantRow } from "../components/RestaurantRow";
import { BadgeChip, MealRow } from "../components/ui";
import { cities, earnedBadges, getRestaurant, MEAL_CATEGORIES, sampleReviews, search, TILES, topMeals, type City, type MealCategory, type Tile } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { useStore } from "../lib/store";

export function Dashboard() {
  const { citySlug, savedRestaurants, myReviews } = useStore();
  const badges = earnedBadges(myReviews.length);
  const navigate = useNavigate();
  const picker = useRef<HTMLSelectElement>(null);
  const [needCity, setNeedCity] = useState(false);
  const city = cities.find((c) => c.slug === citySlug);
  const saved = savedRestaurants.map(getRestaurant).filter((r) => r !== undefined);

  function openTile(tile: Tile) {
    if (!city) {
      setNeedCity(true);
      picker.current?.focus();
      return;
    }
    trackEvent(`tile_${tile.id}`);
    navigate(`/search?tile=${tile.id}`);
  }

  return (
    <>
      <section className="identity">
        <img className="identity-photo" src="/images/scout.jpg" alt="Scout, the GlutenScout guide" />
        <div>
          <h1 className="identity-title">Hi, I'm Scout.</h1>
          <p className="identity-text">Let's find a meal you can feel good about.</p>
          {/* Earned badges stay in view, which testers wanted from the Scout videos. */}
          {badges.length > 0 && (
            <Link to="/profile" className="badge-row" aria-label={`Your badges: ${badges.map((b) => b.label).join(", ")}`}>
              <span className="badge-row-label" aria-hidden="true">Your badges</span>
              {badges.map((b) => <BadgeChip key={b.id} label={b.label} />)}
            </Link>
          )}
        </div>
      </section>

      <CityPicker ref={picker} prominent error={needCity && !city ? "Choose your city first." : undefined} />

      <section aria-labelledby="tiles-heading">
        <h2 id="tiles-heading" className="section-header">What sounds good?</h2>
        {/* Quieter until there's a city: the picker above is the next step. */}
        <ul className={`tile-grid${city ? "" : " tile-grid-waiting"}`}>
          {TILES.map((tile) => (
            <li key={tile.id}>
              <button type="button" className="tile" onClick={() => openTile(tile)}>
                <img className="tile-img" src={tile.image} alt="" loading="lazy" />
                <span className="tile-label">{tile.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {city && <TopRated city={city} />}

      <section aria-labelledby="saved-heading">
        <h2 id="saved-heading" className="section-header">Your trusted places</h2>
        {saved.length ? (
          <ul className="row-list">
            {saved.map((r) => (
              <li key={r.id}>
                <RestaurantRow result={search({ cityId: r.cityId }).find((x) => x.restaurant.id === r.id)!} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            Nothing saved yet. <Link to="/search">Find a place you trust</Link> and save it to keep it here.
          </p>
        )}
      </section>
    </>
  );
}

// The best-rated gluten-free meals in the city, one kind of food at a time.
function TopRated({ city }: { city: City }) {
  const { myReviews, reviewsFor } = useStore();
  const [category, setCategory] = useState<MealCategory>("entree");
  const top = topMeals(city.id, category, [...sampleReviews, ...myReviews]);
  const label = MEAL_CATEGORIES.find((c) => c.id === category)!.label;

  function choose(id: MealCategory) {
    trackEvent(`top_${id}`);
    setCategory(id);
  }

  return (
    <section aria-labelledby="top-heading">
      <h2 id="top-heading" className="section-header">Top-rated in {city.name}</h2>
      <div className="filter-chips" role="group" aria-label="Kind of food">
        {MEAL_CATEGORIES.map((c) => (
          <button key={c.id} type="button" className="filter-chip" aria-pressed={c.id === category} onClick={() => choose(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {top.length ? (
        <ol className="meal-list" aria-label={`Top-rated ${label.toLowerCase()}`}>
          {top.map((t) => (
            <li key={t.meal.id}>
              <MealRow meal={t.meal} foodReviews={reviewsFor(t.meal.id)} restaurantName={t.restaurant.name} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">Nobody has rated {label.toLowerCase()} in {city.name} yet.</p>
      )}
      <p className="meta top-note">Gluten-free meals ranked by diner ratings. A meal with more ratings counts for more than one lucky review.</p>
    </section>
  );
}

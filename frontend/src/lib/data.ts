// Sample data and the rules for reading it. No React here, so it's easy to test.
// sample.json is exported from the Go app's seed data (fictional restaurants).
import sample from "../data/sample.json";

// Meals that contain gluten are left out: testers found them confusing.
export type GFStatus = "gf" | "cross_contact";
export type Evidence = "confirmed" | "conflict" | "unverified";

export interface City { id: number; name: string; state: string; slug: string }
export interface Restaurant {
  id: number; cityId: number; name: string; address: string; cuisine: string;
  description: string; phone: string; goodForGroups: boolean;
}
export interface Meal {
  id: number; restaurantId: number; name: string; description: string; photo: string;
  gfStatus: GFStatus; gfNote: string; foodType: string;
}
export interface Review {
  id: number; mealId: number; author: string; body: string;
  reviewerType: string; rating: number; createdAt: string;
  hasPhoto?: boolean; // the photo itself is on this device, under the review's id
  editedAt?: string; // set when the diner changes their own review
}
export interface SafetyProfile {
  restaurantId: number; verifiedOn: string; answersUpdatedOn: string | null; conflictNote: string;
}
export interface Precaution { restaurantId: number; label: string; status: Evidence }
// One piece of evidence about one practice. How it's known matters more than
// how many: a diner who watched it beats staff saying so, so they're never mixed.
export type EvidenceKind = "saw" | "told" | "saw_otherwise";
export interface EvidenceItem {
  restaurantId: number; practice: string; kind: EvidenceKind;
  author: string; reviewerType: string; date: string; note?: string;
}
// Food photos aren't here: those belong to meals, because they come from diners.
export interface Photo { restaurantId: number; kind: "restaurant" | "prep" | "menu"; url: string; alt: string; addedOn?: string }

export const cities = sample.cities as City[];
export const restaurants = sample.restaurants as Restaurant[];
export const meals = sample.meals as Meal[];
export const sampleReviews = sample.reviews as Review[];
const safetyProfiles = sample.safetyProfiles as SafetyProfile[];
const precautions = sample.precautions as Precaution[];
const photos = sample.photos as Photo[];
const evidence = sample.evidence as EvidenceItem[];

export const getRestaurant = (id: number) => restaurants.find((r) => r.id === id);
export const getMeal = (id: number) => meals.find((m) => m.id === id);
export const mealsFor = (restaurantId: number) => meals.filter((m) => m.restaurantId === restaurantId);
export const safetyFor = (restaurantId: number) => safetyProfiles.find((s) => s.restaurantId === restaurantId);
export const precautionsFor = (restaurantId: number) => precautions.filter((p) => p.restaurantId === restaurantId);
export const photosFor = (restaurantId: number) => photos.filter((p) => p.restaurantId === restaurantId);
// Newest first, so the latest word on a practice is on top.
export const evidenceFor = (restaurantId: number, practice: string) =>
  evidence.filter((e) => e.restaurantId === restaurantId && e.practice === practice).sort((a, b) => b.date.localeCompare(a.date));

// Practices most likely to change someone's mind come first.
const LEVEL_ORDER: Record<Evidence, number> = { conflict: 0, unverified: 1, confirmed: 2 };
export const sortedPrecautions = (restaurantId: number) =>
  [...precautionsFor(restaurantId)].sort((a, b) => LEVEL_ORDER[a.status] - LEVEL_ORDER[b.status]);

// The one line under each practice, e.g. "3 diners saw it · 1 saw something different".
export function evidenceSummary(items: EvidenceItem[]): string {
  const saw = items.filter((e) => e.kind === "saw").length;
  const otherwise = items.filter((e) => e.kind === "saw_otherwise").length;
  const told = items.filter((e) => e.kind === "told").length;
  const parts: string[] = [];
  if (otherwise) parts.push(`${otherwise} saw something different`);
  if (saw) parts.push(`${saw} ${saw === 1 ? "diner" : "diners"} saw it`);
  if (told) parts.push(saw || otherwise ? `${told} told by staff` : "Only staff have said so");
  return parts.join(" · ") || "No reports yet";
}

// "3 months ago": the age is what people weigh, so they don't do the math.
export function age(iso: string, today = new Date()): string {
  const days = Math.max(0, Math.floor((today.getTime() - new Date(iso).getTime()) / 86_400_000));
  if (days < 1) return "today";
  if (days < 31) return days === 1 ? "1 day ago" : `${days} days ago`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return months === 1 ? "1 month ago" : `${months} months ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}
// Every .jpg photo has a small copy in a thumbs/ folder beside it, for lists and cards.
export const thumb = (src: string) => (src.endsWith(".jpg") ? src.replace(/\/([^/]+)$/, "/thumbs/$1") : src);

export const REVIEWER_TYPES = [
  { value: "celiac", label: "Celiac" },
  { value: "strict", label: "Strict GF" },
  { value: "sensitive", label: "Gluten-sensitive" },
  { value: "restaurant", label: "Restaurant" },
];
export const reviewerLabel = (value: string) => REVIEWER_TYPES.find((t) => t.value === value)?.label ?? "";

// Earned by writing reviews. They replace the Scout videos: testers liked
// badges that stay visible, not clips that play once. A badge rates how much
// someone has reviewed, never how safe a meal is.
export const BADGES = [
  { id: "first", label: "First review", need: 1 },
  { id: "regular", label: "Regular reviewer", need: 3 },
  { id: "top", label: "Top reviewer", need: 5 },
] as const;
export type Badge = (typeof BADGES)[number];
export const earnedBadges = (reviewCount: number): Badge[] => BADGES.filter((b) => reviewCount >= b.need);
// The badge shown beside other diners' names. "First review" is left off,
// since nearly everyone has it and it says little about the reviewer.
export function reviewerBadge(reviewCount: number): Badge | undefined {
  return earnedBadges(reviewCount).filter((b) => b.id !== "first").pop();
}
// A badge that writing one more review would earn, for the "posted" message.
export const badgeEarnedAt = (reviewCount: number) => BADGES.find((b) => b.need === reviewCount);
// Reviews are counted per name and reviewer type, since there are no accounts.
export const reviewerKey = (r: Pick<Review, "author" | "reviewerType">) => `${r.author}|${r.reviewerType}`;

// Dates are stored without a time, so read them as UTC: otherwise "Sep 12"
// can show as "Sep 11" west of Greenwich.
export function shortDate(iso: string, withYear = false): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC", ...(withYear ? { year: "numeric" } : {}),
  });
}

// The status shown on the safety button, search results and the sheet. Warnings
// have to show on the page, because anyone can skip a button. Copy rule: name
// what's known, and never call a restaurant "safe".
export type SafetyLevel = Evidence | "none";
export interface SafetyStatus { level: SafetyLevel; label: string; summary: string; verifiedOn?: string }

export function safetyStatus(restaurantId: number): SafetyStatus {
  const profile = safetyFor(restaurantId);
  if (!profile) {
    return { level: "none", label: "No safety information yet", summary: "Nobody has reported on this kitchen yet. Call ahead and ask before you order." };
  }
  const list = precautionsFor(restaurantId);
  const { verifiedOn } = profile;
  if (profile.conflictNote || list.some((p) => p.status === "conflict")) {
    return { level: "conflict", label: "Reports disagree", summary: profile.conflictNote || "Reports don't agree about the practices below.", verifiedOn };
  }
  if (list.length === 0 || list.some((p) => p.status === "unverified")) {
    return { level: "unverified", label: "Some details unconfirmed", summary: "Some practices haven't been backed up by diners, or the information is out of date.", verifiedOn };
  }
  return { level: "confirmed", label: "Practices confirmed", summary: "The restaurant and recent gluten-free diners agree on the practices below.", verifiedOn };
}

// Dashboard tiles. A plain list so tiles can change after testing: the set
// is a guess until interviews and Clarity data back it up. A cuisine tile
// only groups restaurants; it says nothing about how safe that cuisine is.
export interface Tile {
  id: string;
  label: string;
  cuisines?: string[];
  foodType?: string;
  groups?: boolean;
  image: string; // a photo that says the category at a glance; not a specific restaurant
}
export const TILES: Tile[] = [
  { id: "american", label: "American", cuisines: ["American", "Burgers", "Steakhouse", "Barbecue", "Fried chicken", "Cafe"], image: "/images/meals/thumbs/classic-smash-burger.jpg" },
  { id: "italian", label: "Italian", cuisines: ["Italian", "Pizza"], image: "/images/meals/thumbs/gf-margherita-pizza.jpg" },
  { id: "mexican", label: "Mexican", cuisines: ["Mexican"], image: "/images/meals/thumbs/carne-asada-tacos.jpg" },
  { id: "thai", label: "Thai", cuisines: ["Thai"], image: "/images/meals/thumbs/pad-thai.jpg" },
  { id: "desserts", label: "Desserts", foodType: "dessert", image: "/images/meals/thumbs/flourless-chocolate-cake.jpg" },
  { id: "groups", label: "Good for mixed groups", groups: true, image: "/images/restaurants/thumbs/maple-and-sage-kitchen.jpg" },
];
export const getTile = (id: string | null) => TILES.find((t) => t.id === id);

const gfMealsFor = (restaurantId: number) => mealsFor(restaurantId).filter((m) => m.gfStatus === "gf");

export interface SearchResult {
  restaurant: Restaurant;
  gfCount: number;      // GF meals, or only GF desserts under the Desserts tile
  countNoun: string;    // "meal" or "dessert"
  matchedMeals: string[]; // GF meals whose name matched the typed search
}

// Finds restaurants in a city (or everywhere when cityId is null) by tile
// and/or typed text. Typed text only matches meals that are GF options, so a
// search for "pizza" never leads with a meal the diner can't eat.
export function search(opts: { cityId: number | null; tile?: Tile; query?: string }): SearchResult[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const tile = opts.tile;
  const out: SearchResult[] = [];
  for (const r of restaurants) {
    if (opts.cityId !== null && r.cityId !== opts.cityId) continue;
    const gf = gfMealsFor(r.id);
    const typed = tile?.foodType ? gf.filter((m) => m.foodType === tile.foodType) : gf;
    if (tile?.cuisines && !tile.cuisines.includes(r.cuisine)) continue;
    if (tile?.groups && !r.goodForGroups) continue;
    if (tile?.foodType && typed.length === 0) continue;
    const matchedMeals = q ? typed.filter((m) => m.name.toLowerCase().includes(q)).map((m) => m.name) : [];
    if (q && matchedMeals.length === 0 &&
        !r.name.toLowerCase().includes(q) && !r.cuisine.toLowerCase().includes(q)) continue;
    out.push({ restaurant: r, gfCount: typed.length, countNoun: tile?.foodType ?? "meal", matchedMeals });
  }
  return out.sort((a, b) => a.restaurant.name.localeCompare(b.restaurant.name));
}

// How the search URL changes. Typing searches the whole city: someone who
// picked American and then types "tacos" has changed their mind, so the tile
// must not quietly narrow the search to nothing.
export function nextSearchParams(current: URLSearchParams, next: { tile?: string | null; q?: string }): URLSearchParams {
  const p = new URLSearchParams(current);
  if (next.q !== undefined) {
    if (next.q) {
      p.set("q", next.q);
      p.delete("tile");
    } else {
      p.delete("q");
    }
  }
  if (next.tile !== undefined) {
    if (next.tile) p.set("tile", next.tile);
    else p.delete("tile");
  }
  return p;
}

export interface RatingSummary { average: number; ratingCount: number; reviewCount: number }

// Restaurant-written reviews carry no rating (restaurants don't rate their own
// food), so they count as reviews but not ratings.
export function summarize(reviews: Review[]): RatingSummary {
  const rated = reviews.filter((r) => r.rating > 0);
  const total = rated.reduce((sum, r) => sum + r.rating, 0);
  return { average: rated.length ? total / rated.length : 0, ratingCount: rated.length, reviewCount: reviews.length };
}

// Top-rated meals on the Dashboard, by kind of food. Testers asked to see the
// best meals without opening restaurant after restaurant.
export const MEAL_CATEGORIES = [
  { id: "entree", label: "Mains" },
  { id: "grain", label: "Pizza, pasta & bowls" },
  { id: "salad", label: "Salads" },
  { id: "dessert", label: "Desserts" },
] as const;
export type MealCategory = (typeof MEAL_CATEGORIES)[number]["id"];
export interface TopMeal { meal: Meal; restaurant: Restaurant; summary: RatingSummary; score: number }

// Ratings are pulled toward a middling 3.5 as if every meal started with two
// such ratings, so one 5-star review can't outrank a meal many diners rate 4.8.
const PRIOR_RATING = 3.5;
const PRIOR_COUNT = 2;
// Below this average a meal isn't "top-rated", however few others there are.
const TOP_MIN_AVERAGE = 3.5;

// Only meals listed as gluten-free: a "top" list shouldn't lead with a meal
// that has a cross-contact warning. Meals nobody has rated, or diners rate
// poorly, are left out.
export function topMeals(cityId: number, category: MealCategory, reviews: Review[], limit = 3): TopMeal[] {
  const out: TopMeal[] = [];
  for (const meal of meals) {
    if (meal.foodType !== category || meal.gfStatus !== "gf") continue;
    const restaurant = getRestaurant(meal.restaurantId);
    if (!restaurant || restaurant.cityId !== cityId) continue;
    const summary = summarize(reviews.filter((r) => r.mealId === meal.id));
    if (!summary.ratingCount || summary.average < TOP_MIN_AVERAGE) continue;
    const score = (summary.average * summary.ratingCount + PRIOR_RATING * PRIOR_COUNT) / (summary.ratingCount + PRIOR_COUNT);
    out.push({ meal, restaurant, summary, score });
  }
  return out.sort((a, b) => b.score - a.score || a.meal.name.localeCompare(b.meal.name)).slice(0, limit);
}

export interface ReviewInput { author: string; reviewerType: string; rating: number; body: string; photo?: Blob }
export type ReviewErrors = Partial<Record<"reviewerType" | "rating" | "body", string>>;

export function validateReview(input: ReviewInput): ReviewErrors {
  const errors: ReviewErrors = {};
  const body = input.body.trim();
  if (!input.reviewerType) errors.reviewerType = "Choose the option that describes you.";
  if (input.reviewerType && input.reviewerType !== "restaurant" && !input.rating) {
    errors.rating = "Choose a food rating from 1 to 5.";
  }
  if (!body) errors.body = "Tell others how it went.";
  else if (body.length > 1000) errors.body = "Keep it to 1000 characters.";
  return errors;
}

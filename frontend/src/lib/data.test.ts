import { describe, expect, it } from "vitest";
import { age, badgeEarnedAt, earnedBadges, reviewerBadge, evidenceFor, evidenceSummary, sortedPrecautions, cities, getTile, meals, mealsFor, nextSearchParams, photosFor, restaurants, safetyStatus, sampleReviews, search, summarize, thumb, TILES, topMeals, MEAL_CATEGORIES, validateReview, type Review } from "./data";

const PROVO = 1;
const getRestaurantCity = (id: number) => restaurants.find((r) => r.id === id)?.cityId;
const names = (r: ReturnType<typeof search>) => r.map((x) => x.restaurant.name);

describe("safetyStatus", () => {
  it("shows a disagreement on the button", () => {
    expect(safetyStatus(1)).toMatchObject({ level: "conflict", label: "Reports disagree", verifiedOn: "2026-09-12" });
  });
  it("says so when a restaurant has no profile", () => {
    expect(safetyStatus(10).level).toBe("none");
  });
  it("never uses the word safe", () => {
    for (let id = 1; id <= 30; id++) {
      const st = safetyStatus(id);
      expect(`${st.label} ${st.summary}`).not.toMatch(/\bsafe\b/i);
    }
  });
});

describe("safety evidence", () => {
  const all = restaurants.flatMap((r) => sortedPrecautions(r.id).map((p) => ({ r, p, items: evidenceFor(r.id, p.label) })));
  it("backs every practice's status with matching evidence", () => {
    for (const { r, p, items } of all) {
      const kinds = items.map((i) => i.kind);
      const where = `${r.name}: ${p.label}`;
      if (p.status === "confirmed") expect(kinds.includes("saw") && !kinds.includes("saw_otherwise"), where).toBe(true);
      if (p.status === "conflict") expect(kinds, where).toContain("saw_otherwise");
      if (p.status === "unverified") expect(kinds, where).not.toContain("saw");
    }
  });
  it("explains every disagreement in words", () => {
    for (const { p, items } of all) if (p.status === "conflict") expect(items.find((i) => i.kind === "saw_otherwise")?.note).toBeTruthy();
  });
  it("puts disagreements first, then unconfirmed, then confirmed", () => {
    expect(sortedPrecautions(1).map((p) => p.status)[0]).toBe("conflict");
    for (const r of restaurants) {
      const order = sortedPrecautions(r.id).map((p) => ["conflict", "unverified", "confirmed"].indexOf(p.status));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });
  it("summarizes how a practice is known, never as safe", () => {
    expect(evidenceSummary([])).toBe("No reports yet");
    const base = { restaurantId: 1, practice: "x", author: "a", reviewerType: "celiac", date: "2026-09-01" };
    expect(evidenceSummary([{ ...base, kind: "told" }])).toBe("Only staff have said so");
    expect(evidenceSummary([{ ...base, kind: "saw" }, { ...base, kind: "saw" }, { ...base, kind: "saw_otherwise" }, { ...base, kind: "told" }]))
      .toBe("1 saw something different · 2 diners saw it · 1 told by staff");
    for (const { items } of all) expect(evidenceSummary(items)).not.toMatch(/\bsafe\b/i);
  });
  it("gives dates an age people don't have to work out", () => {
    const today = new Date("2026-12-04T12:00:00Z");
    expect(age("2026-12-04", today)).toBe("today");
    expect(age("2026-11-20", today)).toBe("14 days ago");
    expect(age("2026-09-04", today)).toBe("2 months ago");
    expect(age("2025-11-01", today)).toBe("1 year ago");
  });
});

describe("badges", () => {
  it("are earned at 1, 3 and 5 reviews", () => {
    expect(earnedBadges(0)).toEqual([]);
    expect(earnedBadges(3).map((b) => b.label)).toEqual(["First review", "Regular reviewer"]);
    expect(badgeEarnedAt(5)?.label).toBe("Top reviewer");
    expect(badgeEarnedAt(4)).toBeUndefined();
  });
  it("show beside other diners only from 3 reviews, with the highest one", () => {
    expect(reviewerBadge(1)).toBeUndefined();
    expect(reviewerBadge(4)?.label).toBe("Regular reviewer");
    expect(reviewerBadge(9)?.label).toBe("Top reviewer");
  });
});

describe("topMeals", () => {
  const review = (mealId: number, rating: number, id = 0) => ({ id, mealId, rating, author: "", body: "", reviewerType: "celiac", createdAt: "2026-12-01" }) as Review;
  it("lists only rated, gluten-free meals of that kind in that city", () => {
    for (const city of cities) for (const c of MEAL_CATEGORIES) {
      for (const t of topMeals(city.id, c.id, sampleReviews, 10)) {
        expect(t.restaurant.cityId).toBe(city.id);
        expect(t.meal).toMatchObject({ foodType: c.id, gfStatus: "gf" });
        expect(t.summary.ratingCount).toBeGreaterThan(0);
        expect(t.summary.average).toBeGreaterThanOrEqual(3.5);
      }
    }
  });
  it("ranks many good ratings above one perfect one", () => {
    const [a, b] = meals.filter((m) => m.gfStatus === "gf" && m.foodType === "entree" && getRestaurantCity(m.restaurantId) === PROVO);
    const reviews = [review(a.id, 5), review(b.id, 5), review(b.id, 5), review(b.id, 4)];
    expect(topMeals(PROVO, "entree", reviews).map((t) => t.meal.id)).toEqual([b.id, a.id]);
  });
  it("leaves out poorly rated meals", () => {
    const m = meals.find((x) => x.gfStatus === "gf" && x.foodType === "salad")!;
    const city = getRestaurantCity(m.restaurantId)!;
    expect(topMeals(city, "salad", [review(m.id, 2)])).toEqual([]);
  });
  it("shows up to three, and something in every city for mains", () => {
    for (const city of cities) {
      const top = topMeals(city.id, "entree", sampleReviews);
      expect(top.length).toBeGreaterThan(0);
      expect(top.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("search", () => {
  it("counts only desserts under the Desserts tile", () => {
    const maple = search({ cityId: PROVO, tile: getTile("desserts") }).find((r) => r.restaurant.name === "Maple & Sage Kitchen");
    expect(maple).toMatchObject({ gfCount: 1, countNoun: "dessert" });
  });
  it("leaves out a restaurant with no gluten-free dessert", () => {
    expect(names(search({ cityId: PROVO, tile: getTile("desserts") }))).not.toContain("Cluck Shack");
  });
  it("groups pizza under Italian", () => {
    expect(names(search({ cityId: PROVO, tile: getTile("italian") }))).toContain("Canyon Hearth Pizza");
  });
  it("shows only group-friendly restaurants under Mixed groups", () => {
    const r = search({ cityId: PROVO, tile: getTile("groups") });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.restaurant.goodForGroups)).toBe(true);
  });
  it("finds typed text in names, cuisines and GF meals, and reports the meal", () => {
    expect(names(search({ cityId: PROVO, query: "lotus" }))).toEqual(["Little Lotus Pho"]);
    const cake = search({ cityId: null, query: "chocolate cake" });
    expect(cake[0].matchedMeals).toEqual(["Flourless Chocolate Cake"]);
  });
  it("doesn't match typed text against meals containing gluten", () => {
    expect(names(search({ cityId: PROVO, query: "chocolate chip" }))).toEqual([]);
  });
  it("has six tiles", () => expect(TILES).toHaveLength(6));
});

// Testers shouldn't hit an empty tile because the sample data is thin.
describe("sample data", () => {
  it("has at least two restaurants for every tile in every city", () => {
    for (const city of cities) {
      for (const tile of TILES) {
        expect(search({ cityId: city.id, tile }).length, `${tile.label} in ${city.name}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it("has enough content to feel real", () => {
    expect(restaurants.length).toBe(30);
    expect(meals.length).toBeGreaterThanOrEqual(110);
    expect(sampleReviews.length).toBeGreaterThanOrEqual(110);
  });
  it("gives every restaurant a restaurant, prep and menu photo", () => {
    for (const r of restaurants) expect(photosFor(r.id).map((p) => p.kind).sort()).toEqual(["menu", "prep", "restaurant"]);
  });
  it("has a photo file, and a thumbnail for every .jpg, behind each image in the data", () => {
    const urls = [...meals.map((m) => m.photo), ...restaurants.flatMap((r) => photosFor(r.id).map((p) => p.url))];
    const files = new Set(Object.keys(import.meta.glob("/public/images/**/*.{jpg,svg}")).map((f) => f.replace("/public", "")));
    const missing = [...urls.flatMap((u) => (u.endsWith(".jpg") ? [u, thumb(u)] : [u])), ...TILES.map((t) => t.image)].filter((u) => !files.has(u));
    expect(missing).toEqual([]);
  });
  it("keeps every safety state for testers to run into", () => {
    const levels = new Set(restaurants.map((r) => safetyStatus(r.id).level));
    expect([...levels].sort()).toEqual(["confirmed", "conflict", "none", "unverified"]);
  });
  it("keeps restaurants with no reviews", () => {
    const empty = restaurants.filter((r) => !mealsFor(r.id).some((m) => sampleReviews.some((v) => v.mealId === m.id)));
    expect(empty.length).toBeGreaterThanOrEqual(2);
  });
  it("never has a sample review call a meal safe", () => {
    expect(sampleReviews.filter((r) => /\bsafe\b/i.test(r.body) && r.id >= 2000)).toEqual([]);
  });
  it("uses phone numbers reserved for fiction", () => {
    for (const r of restaurants) if (r.phone) expect(r.phone).toMatch(/555-01\d\d$/);
  });
});

describe("nextSearchParams", () => {
  it("clears the tile when someone types, so tacos searches the whole city", () => {
    const p = nextSearchParams(new URLSearchParams("tile=american"), { q: "tacos" });
    expect(p.toString()).toBe("q=tacos");
    expect(names(search({ cityId: PROVO, tile: getTile(p.get("tile")), query: p.get("q")! }))).toContain("Sunrise Taqueria");
  });
  it("keeps the tile when the search box is emptied", () => {
    expect(nextSearchParams(new URLSearchParams("tile=thai&q=x"), { q: "" }).toString()).toBe("tile=thai");
  });
  it("keeps the text when a tile is tapped", () => {
    expect(nextSearchParams(new URLSearchParams("q=tacos"), { tile: "american" }).toString()).toBe("q=tacos&tile=american");
  });
  it("removes the tile for All", () => {
    expect(nextSearchParams(new URLSearchParams("tile=thai"), { tile: null }).toString()).toBe("");
  });
});

describe("summarize", () => {
  const review = (rating: number) => ({ rating }) as Review;
  it("leaves unrated reviews out of the average", () => {
    expect(summarize([review(4), review(5), review(0)])).toEqual({ average: 4.5, ratingCount: 2, reviewCount: 3 });
  });
});

describe("validateReview", () => {
  const good = { author: "", reviewerType: "celiac", rating: 5, body: "Great" };
  it("accepts a complete review", () => expect(validateReview(good)).toEqual({}));
  it("requires a reviewer type, rating and text", () => {
    expect(Object.keys(validateReview({ author: "", reviewerType: "", rating: 0, body: " " })).sort()).toEqual(["body", "reviewerType"]);
    expect(validateReview({ ...good, rating: 0 }).rating).toBeTruthy();
  });
  it("doesn't ask restaurants to rate their own food", () => {
    expect(validateReview({ ...good, reviewerType: "restaurant", rating: 0 })).toEqual({});
  });
  it("limits length", () => expect(validateReview({ ...good, body: "x".repeat(1001) }).body).toBeTruthy());
});

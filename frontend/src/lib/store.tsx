// What the prototype remembers for one visitor: chosen city, saved meals and
// places, new reviews, upvotes. It lives in the browser because there are no accounts yet,
// and starts empty, which is what a real first-time user sees.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { reviewerKey, sampleReviews, type Review, type ReviewInput } from "./data";
import { clarityEnabled, startClarity, stopClarity } from "./clarity";
import { clearPhotos, deletePhoto, savePhoto } from "./photos";

export type Theme = "auto" | "light" | "dark";

interface Saved {
  citySlug: string | null;
  savedRestaurants: number[];
  savedMeals: number[];
  upvotedMeals: number[];
  myReviews: Review[];
  theme: Theme;
  started: boolean; // has seen the first-time start screen
  reviewerType: string | null; // Celiac, Strict GF...: filled in on their reviews
  recording: boolean; // allows Clarity, once it's turned on for the app
}
const EMPTY: Saved = {
  citySlug: null, savedRestaurants: [], savedMeals: [], upvotedMeals: [], myReviews: [], theme: "auto",
  started: false, reviewerType: null, recording: true,
};
const KEY = "glutenscout-prototype";

// Storage can throw in private windows, so the app must still work without it.
function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}
function persist(state: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Nothing to do: the choice just won't survive a refresh.
  }
}

interface Store extends Saved {
  setCity(slug: string): void;
  toggleSaved(id: number): void;
  toggleSavedMeal(id: number): void;
  toggleUpvote(id: number): void;
  addReview(mealId: number, input: ReviewInput): void;
  // photo: undefined keeps the current photo, null removes it, a Blob replaces it.
  editReview(id: number, input: ReviewInput, photo: Blob | null | undefined): void;
  deleteReview(id: number): void;
  setTheme(theme: Theme): void;
  finishStart(reviewerType: string | null): void;
  setReviewerType(reviewerType: string | null): void;
  restart(): void;
  setRecording(on: boolean): void;
  reset(): void;
  reviewsFor(mealId: number): Review[];
  reviewCountFor(review: Pick<Review, "author" | "reviewerType">): number;
}
const Ctx = createContext<Store | null>(null);

const toggled = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Saved>(load);

  useEffect(() => persist(state), [state]);
  useEffect(() => {
    if (state.theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", state.theme);
  }, [state.theme]);
  // Recording starts only after the start screen, where people see the notice
  // and pick a dietary option, so that choice is never part of a recording.
  useEffect(() => {
    if (!state.started || !state.recording) return;
    startClarity();
  }, [state.started, state.recording]);

  // How many reviews each diner has written, for the badges beside their names.
  const reviewCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of [...sampleReviews, ...state.myReviews]) counts.set(reviewerKey(r), (counts.get(reviewerKey(r)) ?? 0) + 1);
    return counts;
  }, [state.myReviews]);

  const update = useCallback((change: (s: Saved) => Partial<Saved>) => {
    setState((s) => ({ ...s, ...change(s) }));
  }, []);

  const store = useMemo<Store>(() => ({
    ...state,
    setCity: (citySlug) => update(() => ({ citySlug })),
    toggleSaved: (id) => update((s) => ({ savedRestaurants: toggled(s.savedRestaurants, id) })),
    toggleSavedMeal: (id) => update((s) => ({ savedMeals: toggled(s.savedMeals, id) })),
    toggleUpvote: (id) => update((s) => ({ upvotedMeals: toggled(s.upvotedMeals, id) })),
    addReview: (mealId, input) => {
      const id = Date.now();
      if (input.photo) savePhoto(id, input.photo);
      update((s) => ({
        myReviews: [...s.myReviews, {
          id, mealId, author: input.author.trim() || "Anonymous", body: input.body.trim(),
          reviewerType: input.reviewerType,
          rating: input.reviewerType === "restaurant" ? 0 : input.rating,
          createdAt: new Date().toISOString(),
          ...(input.photo ? { hasPhoto: true } : {}),
        }],
      }));
    },
    // The review keeps its place and date; "Edited" shows it changed.
    editReview: (id, input, photo) => {
      if (photo) savePhoto(id, photo);
      if (photo === null) deletePhoto(id);
      update((s) => ({
        myReviews: s.myReviews.map((r) => {
          if (r.id !== id) return r;
          const next: Review = {
            ...r, author: input.author.trim() || "Anonymous", body: input.body.trim(),
            reviewerType: input.reviewerType,
            rating: input.reviewerType === "restaurant" ? 0 : input.rating,
            editedAt: new Date().toISOString(),
          };
          if (photo) next.hasPhoto = true;
          if (photo === null) delete next.hasPhoto;
          return next;
        }),
      }));
    },
    // Only this visitor's own reviews can be deleted; sample reviews aren't in this list.
    deleteReview: (id) => {
      deletePhoto(id);
      update((s) => ({ myReviews: s.myReviews.filter((r) => r.id !== id) }));
    },
    setTheme: (theme) => update(() => ({ theme })),
    finishStart: (reviewerType) => update(() => ({ started: true, reviewerType })),
    setReviewerType: (reviewerType) => update(() => ({ reviewerType })),
    restart: () => update(() => ({ started: false })),
    setRecording: (recording) => {
      update(() => ({ recording }));
      if (!recording && clarityEnabled) {
        stopClarity();
        // A fresh page guarantees the script is gone, once the choice is saved.
        window.setTimeout(() => window.location.reload(), 50);
      }
    },
    reset: () => {
      clearPhotos();
      update((s) => ({ ...s, savedRestaurants: [], savedMeals: [], upvotedMeals: [], myReviews: [] }));
    },
    // Newest first, with this visitor's own reviews included.
    reviewsFor: (mealId) => [...sampleReviews, ...state.myReviews]
      .filter((r) => r.mealId === mealId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    reviewCountFor: (review) => reviewCounts.get(reviewerKey(review)) ?? 0,
  }), [state, update, reviewCounts]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

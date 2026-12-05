import { Link } from "react-router-dom";
import { mealsFor, photosFor, safetyStatus, shortDate, thumb, type SearchResult } from "../lib/data";
import { StatusIcon } from "./SafetySheet";
import { Img, Rating, useRestaurantSummary } from "./ui";

export function RestaurantRow({ result, foodType }: { result: SearchResult; foodType?: string }) {
  const { restaurant: r, gfCount, countNoun, matchedMeals } = result;
  const summary = useRestaurantSummary(mealsFor(r.id).map((m) => m.id));
  const status = safetyStatus(r.id);
  const photo = photosFor(r.id).find((p) => p.kind === "restaurant");
  return (
    <Link className="restaurant-row" to={`/restaurants/${r.id}${foodType ? `?food=${foodType}` : ""}`}>
      <Img className="row-thumb" src={thumb(photo?.url ?? "")} alt="" />
      <div className="row-body">
        <h3>{r.name}</h3>
        <Rating summary={summary} />
        <span className="meta">
          {r.cuisine} · {gfCount} GF {countNoun}{gfCount === 1 ? "" : "s"}{r.goodForGroups ? " · Good for groups" : ""}
        </span>
        {matchedMeals.length > 0 && <span className="row-match">Has {matchedMeals.join(", ")}</span>}
        {/* The same status as the restaurant page: warnings are seen early. */}
        <span className={`status-pill status-${status.level}`}>
          <StatusIcon level={status.level} />{status.label}
          {status.verifiedOn && <span className="status-pill-date">· Verified {shortDate(status.verifiedOn)}</span>}
        </span>
      </div>
      <span className="chevron" aria-hidden="true">›</span>
    </Link>
  );
}

import { age, evidenceFor, evidenceSummary, reviewerLabel, safetyFor, safetyStatus, shortDate, sortedPrecautions, type EvidenceItem, type EvidenceKind, type Precaution, type Restaurant, type SafetyLevel } from "../lib/data";
import { trackEvent } from "../lib/clarity";
import { EvidenceIcon, Icons, Sheet } from "./ui";

// Status is never color alone: each level has its own icon and words too.
export function StatusIcon({ level }: { level: SafetyLevel }) {
  return level === "none" ? Icons.unknown : <EvidenceIcon level={level} />;
}

// The status sits beside the button, so warnings stay on the page even for
// someone who never opens the sheet. The button is green at every level,
// because checking is always the next step.
export function SafetyButton({ restaurantId, onClick }: { restaurantId: number; onClick(): void }) {
  const status = safetyStatus(restaurantId);
  return (
    <div className="safety-row">
      <div className={`safety-status status-${status.level}`}>
        <span className="safety-status-label"><StatusIcon level={status.level} />{status.label}</span>
        {status.verifiedOn && <span className="safety-status-date">Verified {shortDate(status.verifiedOn)}</span>}
      </div>
      <button type="button" className="safety-button" onClick={onClick}>
        {Icons.clipboard}
        <span className="safety-button-title">Check kitchen safety</span>
      </button>
    </div>
  );
}

const LEVEL_WORDS = { confirmed: "Confirmed", conflict: "Reports disagree", unverified: "Not confirmed yet" };

// "Saw something different" comes first: people would rather hear about a risk
// than have someone guess.
const GROUPS: { kind: EvidenceKind; title: string }[] = [
  { kind: "saw_otherwise", title: "Saw something different" },
  { kind: "saw", title: "Saw it happen" },
  { kind: "told", title: "Staff or the restaurant said so" },
];

function EvidenceEntry({ item }: { item: EvidenceItem }) {
  const tag = item.reviewerType === "restaurant" ? "" : reviewerLabel(item.reviewerType);
  return (
    <li className="evidence-entry" data-clarity-mask="true">
      <p className="evidence-who">
        <strong>{item.author === "Restaurant" ? "The restaurant" : item.author}</strong>
        {tag && <span className="reviewer-tag">{tag}</span>}
      </p>
      <p className="evidence-when"><time dateTime={item.date}>{shortDate(item.date, true)}</time> · {age(item.date)}</p>
      {item.note && <p className="evidence-note">{item.note}</p>}
    </li>
  );
}

// One practice: a single summary line, and every piece of evidence one tap away.
function PracticeRow({ restaurantId, practice }: { restaurantId: number; practice: Precaution }) {
  const items = evidenceFor(restaurantId, practice.label);
  return (
    <li>
      <details className={`practice-item practice-${practice.status}`} onToggle={(e) => { if (e.currentTarget.open) trackEvent("practice_opened"); }}>
        <summary>
          <span className="practice-title">
            <EvidenceIcon level={practice.status} />
            <span><span className="visually-hidden">{LEVEL_WORDS[practice.status]}: </span>{practice.label}</span>
          </span>
          <span className="practice-summary">
            {practice.status !== "confirmed" && <strong>{LEVEL_WORDS[practice.status]} · </strong>}
            {evidenceSummary(items)}
          </span>
        </summary>
        {GROUPS.map((g) => {
          const group = items.filter((i) => i.kind === g.kind);
          if (!group.length) return null;
          return (
            <section key={g.kind} className="evidence-group">
              <h4 className="practice-heading">{g.title} ({group.length})</h4>
              <ul>{group.map((i, n) => <EvidenceEntry key={n} item={i} />)}</ul>
            </section>
          );
        })}
      </details>
    </li>
  );
}

// Answers in order: what's the situation, how is each practice known, and what
// to ask. Details are folded, so the first view stays short.
export function SafetySheet({ restaurant, open, onClose }: { restaurant: Restaurant; open: boolean; onClose(): void }) {
  const profile = safetyFor(restaurant.id);
  const list = sortedPrecautions(restaurant.id);
  const status = safetyStatus(restaurant.id);
  const askAbout = list.filter((p) => p.status !== "confirmed");
  const digits = restaurant.phone.replace(/\D/g, "");

  return (
    <Sheet
      open={open} onClose={onClose} title="Kitchen safety"
      // Only OK down here: Call used to sit beside it and got tapped by accident.
      footer={<button type="button" className="button button-full" onClick={onClose}>OK</button>}
    >
      <div className={`status-banner status-${status.level}`}>
        <p className="status-banner-title"><StatusIcon level={status.level} />{status.label}</p>
        <p className="status-banner-text">{status.summary}</p>
      </div>

      {list.length > 0 && (
        <section className="practice-group">
          <h3 className="practice-heading">Kitchen practices · tap one to see who reported it</h3>
          <ul className="practice-list">
            {list.map((p) => <PracticeRow key={p.label} restaurantId={restaurant.id} practice={p} />)}
          </ul>
        </section>
      )}

      {profile && (
        <p className="sheet-fineprint">
          Last verified {shortDate(profile.verifiedOn, true)} ({age(profile.verifiedOn)}) · Evidence, not a guarantee<br />
          {profile.answersUpdatedOn ? `Restaurant answered ${shortDate(profile.answersUpdatedOn, true)}` : "Restaurant hasn't answered yet"}
        </p>
      )}

      <section className="call-ahead">
        <h3 className="practice-heading">Call ahead</h3>
        {digits
          ? <a className="button-secondary button-full" href={`tel:+1${digits}`} onClick={() => trackEvent("call_tapped")}>Call {restaurant.phone}</a>
          : <p className="meta">We don't have a phone number for this restaurant yet.</p>}
        <details className="sheet-details">
          <summary>Questions to ask</summary>
          <ol className="script">
            <li>Which dishes can you make gluten-free today?</li>
            <li>Do cooks change gloves and use clean utensils for gluten-free orders?</li>
            <li>Is there a separate prep area? Are fryers, ovens or grills shared?</li>
            {askAbout.length > 0 && <li>Can you tell me about: {askAbout.map((p) => p.label.toLowerCase()).join(", ")}?</li>}
          </ol>
        </details>
      </section>

      <details className="sheet-details">
        <summary>How this works</summary>
        <p>Each practice shows how it's known. A diner who saw it happen counts for more than staff saying so, and anyone who saw something different is listed first.</p>
        <dl className="levels">
          <dt>{Icons.check} Confirmed</dt>
          <dd>Recent gluten-free diners saw it, and nobody saw something different.</dd>
          <dt>{Icons.conflict} Reports disagree</dt>
          <dd>At least one diner saw something different from what others reported.</dd>
          <dt>{Icons.clock} Not confirmed yet</dt>
          <dd>Only staff or the restaurant have said so. No diner has seen it yet.</dd>
        </dl>
        <p>Stars rate the food, not gluten safety.</p>
      </details>
    </Sheet>
  );
}

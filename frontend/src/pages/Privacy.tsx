import { Link } from "react-router-dom";
import { clarityEnabled } from "../lib/clarity";
import { monitoringEnabled } from "../lib/monitoring";
import { useStore } from "../lib/store";
import { ScreenHeader } from "../components/ui";

// DRAFT wording, based on Microsoft's sample disclosure. Review it before
// turning Clarity on.
export function Privacy() {
  const { started } = useStore();
  return (
    <>
      <ScreenHeader title="Privacy" fallback="/" />
      <h1 className="page-title">Privacy</h1>
      <p>GlutenScout is a prototype for people 18 and older. It uses sample data about fictional restaurants.</p>
      <h2 className="section-header">What stays on your device</h2>
      <p>Your city, saved meals and places, reviews, review photos and the option you chose about your diet stay in this browser. They aren't sent to GlutenScout, and nobody else can see them. Photos are made smaller before they're saved, which also removes hidden details like where they were taken.</p>
      {monitoringEnabled && (
        <>
          <h2 className="section-header">Error reports</h2>
          <p>When something breaks, we send a report to Sentry so we can fix it. It says what went wrong, which page you were on, and your browser and device type. It doesn't include your name, IP address, what you typed or your dietary choice.</p>
        </>
      )}
      <h2 className="section-header">Session recordings</h2>
      {clarityEnabled ? (
        <>
          <p>We use Microsoft Clarity to see how people use this prototype, so we can improve it. Clarity captures session replays, heatmaps, and how you tap and scroll, using cookies and similar technology. It's not used for advertising.</p>
          <p>We hide what you type, reviews, and your dietary choice from these recordings. Using this prototype means you agree that we and Microsoft can collect and use this data. You can turn recording off anytime{started ? <> in <Link to="/profile">Profile</Link></> : " in Profile"}.</p>
          <p>Learn how Microsoft uses data in the <a href="https://www.microsoft.com/privacy/privacystatement" target="_blank" rel="noreferrer">Microsoft Privacy Statement</a>.</p>
        </>
      ) : (
        <p>Session recording is off right now.</p>
      )}
    </>
  );
}

import * as React from "react";

import { env } from "./Environment";
import { SubscribeToDarkModeChanges } from "./Settings/Settings";
import { LegacySynchronousLocalStore } from "./Utility/LegacySynchronousLocalStore";
import { Metrics } from "./Utility/Metrics";
import { TransferLocalStorageToCanonicalURLIfNeeded } from "./Utility/TransferLocalStorage";

export function InitializeLandingPage() {
  const pageLoadData = {
    user_agent: navigator.userAgent
  };
  Metrics.TrackAnonymousEvent(Metrics.Event.LandingPageLoad, pageLoadData);

  cleanAffiliateUrl();

  TransferLocalStorageToCanonicalURLIfNeeded(env.BaseUrl);
  SubscribeToDarkModeChanges();
}

function cleanAffiliateUrl() {
  if (window.URLSearchParams && window.history) {
    const params = new URLSearchParams(window.location.search);
    let didRemoveParams = false;
    for (const key of Array.from(params.keys())) {
      if (key.indexOf("utm_") === 0) {
        didRemoveParams = true;
        params.delete(key);
      }
    }
    if (didRemoveParams) {
      const query = params.toString() ? "?" + params.toString() : "";
      const cleanUrl = window.location.pathname + query + window.location.hash;
      window.history.replaceState(null, "", cleanUrl);
    }
  }
}

export function LandingStart() {
  const [joinEncounterInput, setJoinEncounterInput] = React.useState("");
  const encounterId = joinEncounterInput.split("/").pop();

  const startEncounter = () => {
    LegacySynchronousLocalStore.Delete(
      LegacySynchronousLocalStore.AutoSavedEncounters,
      LegacySynchronousLocalStore.DefaultSavedEncounterId
    );
    window.location.href = `e/${encounterId || env.EncounterId}`;
  };

  const joinEncounter = () => {
    if (encounterId) {
      window.location.href = `p/${encounterId}`;
    }
  };

  return (
    <>
      <div className="start-encounter">
        <span className="button" onClick={startEncounter}>
          Build an Encounter
        </span>
      </div>
      <div className="landing-seperator">or</div>
      <div className="join-encounter">
        <input
          type="text"
          placeholder="Encounter ID or URL"
          value={joinEncounterInput}
          onChange={event => setJoinEncounterInput(event.target.value)}
        />
        <span
          className={`button ${encounterId ? "enabled" : "disabled"}`}
          onClick={joinEncounter}
        >
          Join an Encounter
        </span>
      </div>
    </>
  );
}

import * as React from "react";
import * as SocketIOClient from "socket.io-client";

import { env, LoadEnvironment } from "./Environment";
import { InitializeLandingPage, LandingStart } from "./Landing";
import { ReactPlayerView } from "./PlayerView/ReactPlayerView";
import { render as renderReact } from "react-dom";
import { InitializeSettings, CurrentSettings } from "./Settings/Settings";
import { TrackerViewModel } from "./TrackerViewModel";
import { RegisterBindingHandlers } from "./Utility/CustomBindingHandlers";
import { LegacySynchronousLocalStore } from "./Utility/LegacySynchronousLocalStore";
import { App } from "./App";
import { Metrics } from "./Utility/Metrics";

window.onload = async () => {
  LoadEnvironment();
  RegisterBindingHandlers();
  InitializeSettings();
  if (document.getElementById("tracker")) {
    await LegacySynchronousLocalStore.MigrateItemsToStore();
    if (env.HasEpicInitiative) {
      const customEncounterId = CurrentSettings().PlayerView.CustomEncounterId;
      if (customEncounterId.length) {
        env.EncounterId = customEncounterId;
      }
    }
    const viewModel = new TrackerViewModel(
      SocketIOClient.io({
        transports: ["websocket"]
      })
    );

    const container = document.getElementById("app__container");
    if (!container) {
      throw "#app__container not found";
    }
    renderReact(React.createElement(App, { tracker: viewModel }), container);

    viewModel.ImportEncounterIfAvailable();
    viewModel.ImportFromQueryParamIfAvailable();
    viewModel.GetWhatsNewIfAvailable();
    Metrics.TrackLoad();
  }

  if (document.getElementById("playerview")) {
    const encounterId = env.EncounterId;
    const container = document.getElementById("playerview__container");
    if (!container) {
      throw "#playerview__container not found";
    }
    const playerView = new ReactPlayerView(container, encounterId);
    playerView.LoadEncounterFromServer();
    playerView.ConnectToSocket(
      SocketIOClient.io({
        transports: ["websocket"]
      })
    );
  }

  if (document.getElementById("landing")) {
    InitializeLandingPage();
    const container = document.getElementById("landing-start__container");
    if (!container) {
      throw "#landing-start__container not found";
    }
    renderReact(React.createElement(LandingStart), container);
  }

  const loadingSplash = document.querySelector<HTMLElement>(".loading-splash");
  if (loadingSplash) {
    loadingSplash.style.display = "none";
  }
};

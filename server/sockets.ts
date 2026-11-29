import * as express from "express";

import * as redis from "redis";

import { createAdapter } from "@socket.io/redis-adapter";
import * as SocketIO from "socket.io";

import { CombatStats } from "../common/CombatStats";
import { PlayerViewSettings } from "../common/PlayerViewSettings";
import { getDefaultSettings } from "../common/Settings";
import { PlayerViewManager } from "./playerviewmanager";
import { EncounterState } from "../common/EncounterState";
import { PlayerViewCombatantState } from "../common/PlayerViewCombatantState";
import { ValidateEncounterId } from "../common/ValidateEncounterId";

type Session = Express.Request["session"];

export default async function (
  io: SocketIO.Server,
  session: express.RequestHandler,
  playerViews: PlayerViewManager
): Promise<void> {
  if (process.env.REDIS_URL) {
    const pubClient = redis.createClient({
      url: process.env.REDIS_URL,
      socket: { tls: true, rejectUnauthorized: false }
    });
    pubClient.on("error", err =>
      console.warn("Socket IO Redis Publisher:", err)
    );
    const subClient = pubClient.duplicate();
    subClient.on("error", err =>
      console.warn("Socket IO Redis Subscriber:", err)
    );
    await pubClient.connect();
    await subClient.connect();
    const adapter = createAdapter(pubClient, subClient);
    io.adapter(adapter);
  }

  io.engine.use(session);

  io.on(
    "connection",
    function (socket: SocketIO.Socket) {
      const socketSession = (socket.request as express.Request).session;
      if (socketSession === undefined) {
        socket.disconnect(true);
        return;
      }
      const activeSession: Session = socketSession;

      function joinEncounter(id: string) {
        activeSession.encounterId = id;
        socket.join(id);
      }

      socket.on(
        "update encounter",
        function (
          id: string,
          updatedEncounter: EncounterState<PlayerViewCombatantState>
        ) {
          if (!activeSession.hasEpicInitiative) {
            resetEpicInitiativeEncounterFeatures(updatedEncounter);
          }

          joinEncounter(id);
          playerViews.UpdateEncounter(id, updatedEncounter);

          socket.broadcast
            .to(id)
            .volatile.emit("encounter updated", updatedEncounter);
        }
      );

      socket.on(
        "update settings",
        (id: string, updatedSettings: PlayerViewSettings) => {
          if (!activeSession.hasEpicInitiative) {
            resetEpicInitiativeSettings(updatedSettings);
          }

          joinEncounter(id);
          playerViews.UpdateSettings(id, updatedSettings);
          socket.broadcast
            .to(id)
            .volatile.emit("settings updated", updatedSettings);
        }
      );

      socket.on("join encounter", function (id: string) {
        joinEncounter(id);
      });

      socket.on(
        "request custom id",
        async function (id: string, callback: (didGrantId: boolean) => void) {
          if (!activeSession.hasEpicInitiative || !ValidateEncounterId(id)) {
            return callback(false);
          }

          const idAvailable = await playerViews.IdAvailable(id);
          if (idAvailable) {
            const oldId = activeSession.encounterId;
            playerViews.Destroy(oldId!);
            joinEncounter(id);
            return callback(true);
          } else {
            return callback(false);
          }
        }
      );

      socket.on(
        "suggest damage",
        function (
          id: string,
          suggestedCombatantIds: string[],
          suggestedDamage: number,
          suggester: string
        ) {
          joinEncounter(id);
          socket.broadcast
            .to(id)
            .emit(
              "suggest damage",
              suggestedCombatantIds,
              suggestedDamage,
              suggester
            );
        }
      );

      socket.on(
        "suggest tag",
        function (
          id: string,
          suggestedCombatantIds: string[],
          suggestedTag: any,
          suggester: string
        ) {
          joinEncounter(id);
          socket.broadcast
            .to(id)
            .emit(
              "suggest tag",
              suggestedCombatantIds,
              suggestedTag,
              suggester
            );
        }
      );

      socket.on(
        "combat stats",
        function (id: string, combatStats: CombatStats) {
          joinEncounter(id);
          socket.broadcast.to(id).emit("combat stats", combatStats);
        }
      );
    }
  );
}

const emptyCustomStyles = getDefaultSettings().PlayerView.CustomStyles;

function resetEpicInitiativeSettings(settings: PlayerViewSettings) {
  settings.CustomCSS = "";
  settings.CustomStyles = emptyCustomStyles;
  settings.DisplayPortraits = false;
  settings.SplashPortraits = false;
  settings.AllowTagSuggestions = false;
}

function resetEpicInitiativeEncounterFeatures(
  encounterState: EncounterState<PlayerViewCombatantState>
) {
  encounterState.BackgroundImageUrl = undefined;
}

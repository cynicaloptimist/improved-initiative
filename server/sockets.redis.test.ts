import { EventEmitter } from "events";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import * as express from "express";
import { Server } from "socket.io";

import ConfigureSockets from "./sockets";
import { PlayerViewManager } from "./playerviewmanager";

jest.mock("redis", () => ({ createClient: jest.fn() }));
jest.mock("@socket.io/redis-adapter", () => ({ createAdapter: jest.fn() }));

test("handles publisher and subscriber errors before connecting", async () => {
  const previousRedisUrl = process.env.REDIS_URL;
  const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
  const publisher = new EventEmitter();
  const subscriber = new EventEmitter();
  const publisherError = new Error("publisher disconnected");
  const subscriberError = new Error("subscriber disconnected");
  const connectPublisher = jest.fn(async () => {
    publisher.emit("error", publisherError);
  });
  const connectSubscriber = jest.fn(async () => {
    subscriber.emit("error", subscriberError);
  });
  const publisherClient = Object.assign(publisher, {
    connect: connectPublisher,
    duplicate: () => Object.assign(subscriber, { connect: connectSubscriber })
  });
  (createClient as jest.Mock).mockReturnValue(publisherClient);
  const io = {
    adapter: jest.fn(),
    engine: { use: jest.fn() },
    on: jest.fn()
  };

  try {
    process.env.REDIS_URL = "rediss://localhost:6379";
    await ConfigureSockets(
      io as unknown as Server,
      jest.fn() as express.RequestHandler,
      {} as PlayerViewManager
    );

    expect(connectPublisher).toHaveBeenCalledTimes(1);
    expect(connectSubscriber).toHaveBeenCalledTimes(1);
    expect(createAdapter).toHaveBeenCalledWith(publisher, subscriber);
    expect(warning).toHaveBeenCalledWith(
      "Socket IO Redis Publisher:",
      publisherError
    );
    expect(warning).toHaveBeenCalledWith(
      "Socket IO Redis Subscriber:",
      subscriberError
    );
  } finally {
    warning.mockRestore();
    if (previousRedisUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = previousRedisUrl;
    }
  }
});

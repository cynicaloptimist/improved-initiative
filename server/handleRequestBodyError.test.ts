import axios from "axios";
import * as express from "express";
import * as http from "http";
import { AddressInfo } from "net";

import { handleRequestBodyError } from "./handleRequestBodyError";

describe("request body errors", () => {
  let server: http.Server;
  let baseUrl: string;
  let warning: jest.SpyInstance;
  const route = jest.fn();

  beforeAll(done => {
    const app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: false }));
    app.use(handleRequestBodyError);
    app.post("/upload", (req, res) => {
      route(req.body);
      res.sendStatus(204);
    });
    const fallback: express.ErrorRequestHandler = (error, req, res, next) => {
      res.status(error.status || 500).send("Other request error");
    };
    app.use(fallback);
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      done();
    });
  });

  beforeEach(() => {
    route.mockClear();
    warning = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => warning.mockRestore());
  afterAll(done => {
    server.close(done);
  });

  test.each(["application/json", "application/x-www-form-urlencoded"])(
    "logs useful metadata for oversized %s bodies",
    async contentType => {
      const privateData = "x".repeat(102400);
      const body =
        contentType === "application/json"
          ? JSON.stringify({ privateData })
          : `privateData=${privateData}`;
      const response = await axios.post(
        `${baseUrl}/upload?secret=hidden`,
        body,
        {
          headers: { "Content-Type": contentType },
          validateStatus: () => true
        }
      );

      expect(response.status).toBe(413);
      expect(response.data).toBe(
        "Request body too large. Please send less data."
      );
      expect(route).not.toHaveBeenCalled();
      expect(warning).toHaveBeenCalledTimes(1);
      expect(warning).toHaveBeenCalledWith("Request body too large:", {
        method: "POST",
        path: "/upload",
        contentType,
        limitBytes: 102400,
        lengthBytes: Buffer.byteLength(body),
        receivedBytes: undefined
      });
    }
  );

  test("passes valid JSON to the route", async () => {
    const response = await axios.post(`${baseUrl}/upload`, { value: "small" });

    expect(response.status).toBe(204);
    expect(route).toHaveBeenCalledWith({ value: "small" });
    expect(warning).not.toHaveBeenCalled();
  });

  test("passes other parser errors to the next error handler", async () => {
    const response = await axios.post(`${baseUrl}/upload`, "{", {
      headers: { "Content-Type": "application/json" },
      validateStatus: () => true
    });

    expect(response.status).toBe(400);
    expect(response.data).toBe("Other request error");
    expect(route).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
  });

  test("logs received bytes when the total length is unknown", () => {
    const next = jest.fn();
    const response = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn()
    };

    handleRequestBodyError(
      { type: "entity.too.large", limit: 102400, received: 110000 },
      {
        method: "POST",
        path: "/upload",
        get: () => "application/json"
      } as unknown as express.Request,
      response as unknown as express.Response,
      next
    );

    expect(warning).toHaveBeenCalledWith(
      "Request body too large:",
      expect.objectContaining({
        limitBytes: 102400,
        lengthBytes: undefined,
        receivedBytes: 110000
      })
    );
    expect(next).not.toHaveBeenCalled();
  });
});

import axios from "axios";
import * as express from "express";
import { configureOpen5eContent } from "./configureOpen5eContent";

test("Open5e conditions use the revised SRD description across pages", async () => {
  const get = jest
    .spyOn(axios, "get")
    .mockImplementation(async (url: string) => {
      if (!url.includes("/v2/conditions/")) {
        return { data: { results: [], next: null } };
      }
      if (new URL(url).searchParams.get("page") === "1") {
        return {
          data: {
            count: 2,
            next: "/v2/conditions/?page=2",
            results: [
              {
                key: "prone",
                name: "Prone",
                descriptions: [
                  { document: "srd-2014", desc: "Earlier rules" },
                  { document: "srd-2024", desc: "Revised rules" }
                ]
              }
            ]
          }
        };
      }
      return {
        data: {
          count: 2,
          next: null,
          results: [
            {
              key: "open5e-other-condition",
              name: "Other Condition",
              descriptions: [{ document: "a5e-ag", desc: "Other rules" }]
            }
          ]
        }
      };
    });
  const skipApi = process.env.SKIP_OPEN5E_API;
  delete process.env.SKIP_OPEN5E_API;
  try {
    const registerRoute = jest.fn();
    await configureOpen5eContent({
      get: registerRoute
    } as unknown as express.Application);
    const [, conditions] = registerRoute.mock.calls.find(
      ([path]) => path === "/open5e-conditions/"
    );
    const response = { json: jest.fn(), sendStatus: jest.fn() };
    await conditions({}, response);
    expect(response.json).toHaveBeenCalledWith([
      expect.objectContaining({
        Id: "reference-condition-prone",
        Name: "Prone",
        Description: "Revised rules"
      })
    ]);
  } finally {
    get.mockRestore();
    if (skipApi !== undefined) {
      process.env.SKIP_OPEN5E_API = skipApi;
    }
  }
});

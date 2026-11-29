import axios from "axios";
import * as express from "express";
import { configureOpen5eContent } from "./configureOpen5eContent";
import { Open5eGlossaryKeys } from "./Open5eGlossaryKeys";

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

test("Open5e glossary requests and returns only allowlisted rules", async () => {
  const get = jest
    .spyOn(axios, "get")
    .mockImplementation(async (url: string) => {
      if (!url.includes("/v2/rules/")) {
        return { data: { results: [], next: null } };
      }
      return {
        data: {
          results: [
            {
              key: "srd-2024_combat_the-order-of-combat",
              name: "The Order of Combat",
              document: "srd-2024",
              desc: "Combat takes place in rounds."
            },
            {
              key: "srd_actions-in-combat_ready",
              name: "Ready",
              document: "srd-2014",
              desc: "Choose a trigger for your action."
            },
            {
              key: "unlisted-rule",
              name: "Unlisted Rule",
              document: "srd-2024",
              desc: "Other content"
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
    const [, glossary] = registerRoute.mock.calls.find(
      ([path]) => path === "/open5e-glossary/"
    );
    const response = { json: jest.fn(), sendStatus: jest.fn() };
    await glossary({}, response);

    const request = get.mock.calls.find(([url]) => url.includes("/v2/rules/"));
    if (!request) {
      throw new Error("Expected an Open5e rules request");
    }
    expect(new URL(request[0]).searchParams.get("key__in")?.split(",")).toEqual(
      Open5eGlossaryKeys
    );
    expect(response.json).toHaveBeenCalledWith([
      expect.objectContaining({
        Id: "reference-rule-srd-2024_combat_the-order-of-combat",
        Source: "Open5e · SRD 5.2 (2024)",
        SearchAliases: "Initiative Surprise"
      }),
      expect.objectContaining({
        Id: "reference-rule-srd_actions-in-combat_ready",
        Source: "Open5e · SRD 5.1 (2014)"
      })
    ]);
  } finally {
    get.mockRestore();
    if (skipApi !== undefined) {
      process.env.SKIP_OPEN5E_API = skipApi;
    }
  }
});

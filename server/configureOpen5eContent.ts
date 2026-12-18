import axios from "axios";
import * as express from "express";

import * as _ from "lodash";

import { ListingMeta } from "../common/Listable";
import { Condition } from "../common/Condition";
import { ReferenceEntry } from "../common/ReferenceEntry";
import {
  Open5eGlossaryAliases,
  Open5eGlossaryKeys
} from "./Open5eGlossaryKeys";
import { Req, Res } from "./routes";
import { normalizeChallengeRating } from "../common/Toolbox";

const open5eApiUrl = process.env.OPEN5E_API_URL ?? "https://api.open5e.com";

export async function configureOpen5eContent(
  app: express.Application
): Promise<void> {
  app.get("/open5e-conditions/", async (req: Req, res: Res) => {
    if (process.env.SKIP_OPEN5E_API) {
      return res.sendStatus(503);
    }

    try {
      return res.json(await loadOpen5eConditions());
    } catch (error) {
      console.warn("Could not load Open5e conditions:", error.message);
      return res.sendStatus(502);
    }
  });

  app.get("/open5e-glossary/", async (req: Req, res: Res) => {
    if (process.env.SKIP_OPEN5E_API) {
      return res.sendStatus(503);
    }

    try {
      return res.json(await loadOpen5eGlossary());
    } catch (error) {
      console.warn("Could not load Open5e glossary:", error.message);
      return res.sendStatus(502);
    }
  });

  if (process.env.SKIP_OPEN5E_API) {
    console.log("Skipping Open5e API requests due to environment setting.");
    app.get("/open5e/", (req: Req, res: Res) => {
      res.json({
        monsterSources: {},
        spellSources: {}
      });
    });
    return;
  }

  if (process.env.OPEN5E_API_LIMIT) {
    console.log(
      `Using Open5e API limit from environment: ${process.env.OPEN5E_API_LIMIT}`
    );
  }

  const includeMonsterFields =
    "name,key,size,type,alignment,challenge_rating,document";
  const includeSpellFields =
    "name,slug,level,school,document__title,document__slug";

  const monstersSourceUrl = `${open5eApiUrl}/v2/creatures/?limit=500&fields=${includeMonsterFields}`;
  const spellsSourceUrl = `${open5eApiUrl}/v1/spells/?limit=500&fields=${includeSpellFields}`;

  console.log("Loading Open5e monsters");
  const monsterListingsBySource = await getAllListings(
    monstersSourceUrl,
    getMetaForMonster
  );

  console.log("Loading Open5e spells");
  const spellListingsBySource = await getAllListings(
    spellsSourceUrl,
    getMetaForSpell
  );

  app.get("/open5e/", (req: Req, res: Res) => {
    const monsterSources = _.mapValues(
      monsterListingsBySource,
      v => v.sourceTitle
    );
    const spellSources = _.mapValues(spellListingsBySource, v => v.sourceTitle);
    res.json({
      monsterSources,
      spellSources
    });
  });

  for (const sourceSlug in monsterListingsBySource) {
    app.get(`/open5e/${sourceSlug}/`, (req: Req, res: Res) => {
      res.json(monsterListingsBySource[sourceSlug].listings);
    });
  }

  for (const sourceSlug in spellListingsBySource) {
    app.get(`/open5e-spells/${sourceSlug}/`, (req: Req, res: Res) => {
      res.json(spellListingsBySource[sourceSlug].listings);
    });
  }
}

type Open5eCondition = {
  key: string;
  name: string;
  descriptions: { document: string; desc: string }[];
};

async function loadOpen5eGlossary(): Promise<
  (ReferenceEntry & { SearchAliases?: string })[]
> {
  const url = new URL(`${open5eApiUrl}/v2/rules/`);
  url.searchParams.set("key__in", Open5eGlossaryKeys.join(","));
  url.searchParams.set("limit", Open5eGlossaryKeys.length.toString());
  const { data } = await axios.get<{
    results: { key: string; name: string; document: string; desc: string }[];
  }>(url.toString(), { timeout: 5000 });

  const allowedKeys = new Set(Open5eGlossaryKeys);
  const entries = data.results
    .filter(rule => allowedKeys.has(rule.key) && rule.desc?.trim())
    .map(rule => ({
      ...ReferenceEntry.Default(),
      Id: `reference-rule-${rule.key}`,
      Name: rule.name,
      Description: rule.desc,
      Source:
        rule.document === "srd-2024"
          ? "Open5e · SRD 5.2 (2024)"
          : "Open5e · SRD 5.1 (2014)",
      SearchAliases: Open5eGlossaryAliases[rule.key]
    }));
  if (!entries.length) {
    throw new Error("Open5e returned no allowlisted glossary entries");
  }
  return entries;
}

async function loadOpen5eConditions(): Promise<Condition[]> {
  const conditions: Condition[] = [];
  const url = new URL(`${open5eApiUrl}/v2/conditions/`);
  url.searchParams.set("limit", "100");

  let received = 0;
  for (let page = 1; ; page++) {
    url.searchParams.set("page", page.toString());
    const { data } = await axios.get<{
      count: number;
      results: Open5eCondition[];
      next: string | null;
    }>(url.toString(), { timeout: 5000 });

    for (const condition of data.results) {
      const description = condition.descriptions.find(
        entry => entry.document === "srd-2024"
      )?.desc;
      if (description?.trim()) {
        conditions.push({
          ...Condition.Default(),
          Id: `reference-condition-${condition.key}`,
          Name: condition.name,
          Description: description,
          Source: "Open5e · SRD 5.2"
        });
      }
    }

    if (!data.next) {
      break;
    }
    received += data.results.length;
    if (!data.results.length || received >= data.count) {
      throw new Error("Invalid Open5e conditions pagination");
    }
  }

  if (!conditions.length) {
    throw new Error("Open5e returned no SRD 5.2 condition descriptions");
  }
  return conditions;
}

type ListingsWithSourceTitle = {
  sourceTitle: string;
  listings: ListingMeta[];
};

async function getAllListings(
  sourceUrl: string,
  createListingMeta: (r: any) => ListingMeta
): Promise<Record<string, ListingsWithSourceTitle>> {
  let nextUrl = sourceUrl;
  const listingsBySource: Record<string, ListingsWithSourceTitle> = {};
  const apiLimit = process.env.OPEN5E_API_LIMIT
    ? parseInt(process.env.OPEN5E_API_LIMIT)
    : null;
  let totalLoaded = 0;

  do {
    console.log("Loading " + nextUrl);
    try {
      const response = await axios.get(nextUrl);
      const newListingsBySlug = _.groupBy(
        response.data.results,
        r => (r.document__slug as string) ?? (r.document.key as string)
      );
      totalLoaded += response.data.results.length;

      for (const slug in newListingsBySlug) {
        const listingMetas = newListingsBySlug[slug].map(createListingMeta);
        if (listingsBySource[slug]) {
          listingsBySource[slug].listings.push(...listingMetas);
        } else if (listingMetas.length) {
          listingsBySource[slug] = {
            sourceTitle: listingMetas[0].FilterDimensions.Source ?? "unknown",
            listings: listingMetas
          };
        }
      }

      nextUrl = response.data?.next;
    } catch (e) {
      console.warn("Problem loading content", JSON.stringify(e));
    }
  } while (nextUrl && (apiLimit === null || totalLoaded < apiLimit));
  console.log("Done.");

  return listingsBySource;
}

function getMetaForMonster(r: any): ListingMeta {
  const listingMeta: ListingMeta = {
    Id: "open5e-" + r.key,
    Name: r.name,
    Path: "",
    Link: `${open5eApiUrl}/v2/creatures/${r.key}/`,
    LastUpdateMs: 0,
    SearchHint: `${r.name} ${r.type.name} ${r.alignment}`
      .toLocaleLowerCase()
      .replace(/[^\w\s]/g, ""),
    FilterDimensions: {
      Level: normalizeChallengeRating(r.challenge_rating),
      Source: r.document.display_name,
      Type: `${r.type.name}`
    }
  };
  return listingMeta;
}

function getMetaForSpell(r: any): ListingMeta {
  const listingMeta: ListingMeta = {
    Id: "open5e-spell-" + r.slug,
    Name: r.name,
    Path: "",
    Link: `${open5eApiUrl}/v1/spells/${r.slug}/`,
    LastUpdateMs: 0,
    SearchHint: `${r.name} ${r.level} ${r.school}`
      .toLocaleLowerCase()
      .replace(/[^\w\s]/g, ""),
    FilterDimensions: {
      Level: r.level,
      Source: r.document__title,
      Type: r.school
    }
  };
  return listingMeta;
}

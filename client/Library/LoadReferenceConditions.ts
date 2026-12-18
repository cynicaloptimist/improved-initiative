import axios from "axios";
import { uniqBy } from "lodash";
import * as React from "react";
import { Condition } from "../../common/Condition";
import { Conditions2025 } from "../Rules/Conditions";
import { Listing } from "./Listing";
import { CreateReferenceListing } from "./CreateReferenceListing";

const bundledConditionNames = Object.keys(Conditions2025);

export function GetConditionNames(listings: Listing<Condition>[]): string[] {
  const names = listings.map(listing => listing.Meta().Name).filter(Boolean);
  return uniqBy(
    [...names, ...bundledConditionNames],
    name => name.toLowerCase()
  );
}

export function useReferenceConditions(): Listing<Condition>[] {
  const [conditions, setConditions] = React.useState<Listing<Condition>[]>([]);

  React.useEffect(() => {
    let active = true;
    LoadReferenceConditions().then(listings => {
      if (active) {
        setConditions(listings);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return conditions;
}

export async function LoadReferenceConditions(): Promise<Listing<Condition>[]> {
  let conditions: Condition[];
  try {
    const { data } = await axios.get<Condition[]>("/open5e-conditions/", {
      timeout: 12000
    });
    if (!Array.isArray(data) || !data.length) {
      throw new Error("No Open5e conditions returned");
    }
    conditions = data;
  } catch {
    conditions = Object.entries(Conditions2025).map(([name, description]) => ({
      ...Condition.Default(),
      Id: `reference-condition-${name.toLowerCase()}`,
      Name: name,
      Description: description
        .replace(/\s+/g, " ")
        .replace(/<li>\s*/g, "- ")
        .replace(/<\/li>\s*/g, "\n")
        .replace(/<\/p>\s*/g, "\n\n")
        .replace(/<strong>|<\/strong>/g, "**")
        .replace(/<[^>]+>\s*/g, "")
        .trim(),
      Source: "Bundled rules"
    }));
  }

  return conditions.map(condition => CreateReferenceListing(condition));
}

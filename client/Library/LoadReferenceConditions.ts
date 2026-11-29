import axios from "axios";
import { Condition } from "../../common/Condition";
import { Conditions2025 } from "../Rules/Conditions";
import { Listing } from "./Listing";
import { CreateReferenceListing } from "./CreateReferenceListing";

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

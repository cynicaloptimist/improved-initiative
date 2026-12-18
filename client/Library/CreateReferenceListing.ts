import { ReferenceEntry } from "../../common/ReferenceEntry";
import { Listing } from "./Listing";

export function CreateReferenceListing(
  entry: ReferenceEntry,
  searchAliases = ""
): Listing<ReferenceEntry> {
  return new Listing(
    {
      Id: entry.Id,
      Name: entry.Name,
      Path: entry.Path,
      Link: "",
      LastUpdateMs: 0,
      SearchHint: `${ReferenceEntry.GetSearchHint(entry)} ${searchAliases}`,
      FilterDimensions: ReferenceEntry.GetFilterDimensions(entry)
    },
    "server",
    entry
  );
}

import { Listable } from "./Listable";
import { probablyUniqueString } from "./Toolbox";

export interface ReferenceEntry extends Listable {
  Description: string;
  Source: string;
}

export namespace ReferenceEntry {
  export const GetSearchHint = (entry: ReferenceEntry) =>
    `${entry.Name} ${entry.Description}`;

  export const GetFilterDimensions = (entry: ReferenceEntry) => ({
    Source: entry.Source
  });

  export const Default = (): ReferenceEntry => ({
    Id: probablyUniqueString(),
    Version: process.env.VERSION || "0.0.0",
    Name: "",
    Path: "",
    Description: "",
    Source: ""
  });
}

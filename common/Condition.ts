import { Listable } from "./Listable";
import { probablyUniqueString } from "./Toolbox";

export interface Condition extends Listable {
  Description: string;
  Source: string;
}

export namespace Condition {
  export const GetSearchHint = (condition: Condition) =>
    `${condition.Name} ${condition.Description}`;

  export const GetFilterDimensions = (condition: Condition) => ({
    Source: condition.Source
  });

  export const Default = (): Condition => ({
    Id: probablyUniqueString(),
    Version: process.env.VERSION || "0.0.0",
    Name: "",
    Path: "",
    Description: "",
    Source: ""
  });
}

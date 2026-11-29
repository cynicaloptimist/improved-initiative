import {
  IsReferenceEntryLibrary,
  LibraryType,
  ReferenceEntryNames
} from "./Libraries";
import { ListingOrigin } from "./Listing";

type ListingManagementPolicy = {
  edit: "edit" | "copy";
  copyTitle?: string;
  moveDisabledReason?: string;
  deleteDisabledReason?: string;
};

const cannotMovePreloadedContent = "Cannot move preloaded content.";

export function GetListingManagementPolicy(
  libraryType: LibraryType,
  origin: ListingOrigin
): ListingManagementPolicy {
  if (IsReferenceEntryLibrary(libraryType) && origin === "server") {
    return {
      edit: "copy",
      copyTitle: `Copy ${ReferenceEntryNames[libraryType]}`,
      moveDisabledReason: cannotMovePreloadedContent,
      deleteDisabledReason:
        libraryType === "Conditions"
          ? "Cannot delete reference conditions."
          : "Cannot delete Open5e glossary entries."
    };
  }

  if (origin === "open5e" || origin === "open5e-additional") {
    return {
      edit: "edit",
      moveDisabledReason: cannotMovePreloadedContent,
      deleteDisabledReason:
        "Cannot delete preloaded content. You can disable loading this content in the Content tab on the Settings pane."
    };
  }

  return { edit: "edit" };
}

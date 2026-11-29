import { LibraryType } from "./Libraries";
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
  if (libraryType === "Conditions" && origin === "server") {
    return {
      edit: "copy",
      copyTitle: "Copy Condition",
      moveDisabledReason: cannotMovePreloadedContent,
      deleteDisabledReason: "Cannot delete reference conditions."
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

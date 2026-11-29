import * as React from "react";
import { Condition } from "../../../common/Condition";
import { LibrariesCommander } from "../../Commands/LibrariesCommander";
import { ConditionDetails } from "../Components/ConditionDetails";
import { ListingRow } from "../Components/ListingRow";
import { Library } from "../useLibrary";
import { LibraryReferencePane } from "./LibraryReferencePane";

export function ConditionLibraryReferencePane(props: {
  librariesCommander: LibrariesCommander;
  library: Library<Condition>;
}): JSX.Element {
  return (
    <LibraryReferencePane
      listings={props.library.GetAllListings()}
      defaultItem={Condition.Default()}
      listingGroups={[{ groupFn: listing => ({ key: listing.Meta().Path }) }]}
      addNewText="Manage Conditions"
      addNewItem={() =>
        props.librariesCommander.OpenLibraryManagerPane("Conditions")
      }
      renderListingRow={(listing, onPreview, onPreviewOut, showSource) => (
        <ListingRow
          key={listing.Meta().Id}
          name={listing.Meta().Name}
          listing={listing}
          showSource={showSource}
          onAdd={props.librariesCommander.ReferenceConditionListing}
          onPreview={onPreview}
          onPreviewOut={onPreviewOut}
        />
      )}
      renderPreview={(condition, isLoading) =>
        isLoading ? <p>Loading…</p> : <ConditionDetails condition={condition} />
      }
    />
  );
}

import * as React from "react";
import { ReferenceEntry } from "../../../common/ReferenceEntry";
import { LibrariesCommander } from "../../Commands/LibrariesCommander";
import { ReferenceEntryDetails } from "../Components/ReferenceEntryDetails";
import { ListingRow } from "../Components/ListingRow";
import { LibraryFriendlyNames, ReferenceEntryLibrary } from "../Libraries";
import { Listing } from "../Listing";
import { Library } from "../useLibrary";
import { LibraryReferencePane } from "./LibraryReferencePane";

export function ReferenceEntryLibraryPane(props: {
  librariesCommander: LibrariesCommander;
  library: Library<ReferenceEntry>;
  libraryType: ReferenceEntryLibrary;
  openEntry: (listing: Listing<ReferenceEntry>) => boolean;
}): JSX.Element {
  return (
    <LibraryReferencePane
      listings={props.library.GetAllListings()}
      defaultItem={ReferenceEntry.Default()}
      listingGroups={[{ groupFn: listing => ({ key: listing.Meta().Path }) }]}
      addNewText={`Manage ${LibraryFriendlyNames[props.libraryType]}`}
      addNewItem={() =>
        props.librariesCommander.OpenLibraryManagerPane(props.libraryType)
      }
      renderListingRow={(listing, onPreview, onPreviewOut, showSource) => (
        <ListingRow
          key={listing.Meta().Id}
          name={listing.Meta().Name}
          listing={listing}
          showSource={showSource}
          onAdd={props.openEntry}
          onPreview={onPreview}
          onPreviewOut={onPreviewOut}
        />
      )}
      renderPreview={(entry, isLoading) =>
        isLoading ? <p>Loading…</p> : <ReferenceEntryDetails entry={entry} />
      }
    />
  );
}

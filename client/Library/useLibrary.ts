import * as moment from "moment";

import * as React from "react";

import { FilterDimensions, Listable, ListingMeta } from "../../common/Listable";
import { probablyUniqueString } from "../../common/Toolbox";
import { Store } from "../Utility/Store";
import { Listing, ListingOrigin } from "./Listing";

/** A requested update for one logical library listing. */
export interface ListingUpdate<T extends Listable> {
  listing: Listing<T>;
  value: T;
}

export interface Library<T extends Listable> {
  AddListings: (
    newListingMetas: ListingMeta[],
    source: ListingOrigin,
    mapLinkResponse?: (statBlockData: any) => T
  ) => void;
  DeleteListing: (id: string) => Promise<void>;
  SaveNewListing: (newListable: T) => Promise<Listing<T>>;
  SaveEditedListing: (
    listing: Listing<T>,
    newListable: T
  ) => Promise<Listing<T>>;
  UpdateListings: (updates: ListingUpdate<T>[]) => Promise<void>;
  GetOrCreateListingById: (
    listingId: string,
    template?: T
  ) => Promise<Listing<T>>;
  GetAllListings: () => Listing<T>[];
}

export function useLibrary<T extends Listable>(
  storeName: string,
  accountRoute: string,
  callbacks: {
    createEmptyListing: () => T;
    accountSave: (listable: T) => any;
    accountDelete: (listableId: string) => any;
    getSearchHint: (listable: T) => string;
    getFilterDimensions: (listable: T) => FilterDimensions;
    editById?: boolean;
    signalLoadComplete?: (string: "account" | "localAsync") => void;
  }
): Library<T> {
  // locals
  const [listings, setListings] = React.useState<Listing<T>[]>([]);

  const addListing = React.useCallback(
    (newListing: Listing<T>) =>
      setListings(currentListings => {
        if (callbacks.editById && newListing.Origin === "localAsync") {
          return [
            ...currentListings.filter(
              listing => listing.Meta().Id !== newListing.Meta().Id
            ),
            newListing
          ];
        }
        return [...currentListings, newListing];
      }),
    [setListings, callbacks.editById]
  );

  const saveListing = useSaveListing<T>(
    addListing,
    storeName,
    accountRoute,
    callbacks
  );

  const makeListing = React.useCallback(
    (listable: T) => {
      const { Name, Path, Id, LastUpdateMs } = { ...listable };
      const listing: ListingMeta = {
        Name,
        Path,
        Id,
        LastUpdateMs,
        SearchHint: callbacks.getSearchHint(listable),
        FilterDimensions: callbacks.getFilterDimensions(listable),
        Link: storeName
      };
      return listing;
    },
    [storeName, callbacks.getSearchHint, callbacks.getFilterDimensions]
  );

  //exported

  const AddListings = React.useCallback(
    (
      newListingMetas: ListingMeta[],
      source: ListingOrigin,
      mapLinkResponse?: (statBlockData: any) => T
    ) => {
      setListings(currentListings => [
        ...currentListings,
        ...newListingMetas.map(
          m => new Listing<T>(m, source, undefined, mapLinkResponse)
        )
      ]);
    },
    [setListings]
  );

  const DeleteListing = React.useCallback(
    async (id: string) => {
      setListings(currentListings =>
        currentListings.filter(s => s.Meta().Id !== id)
      );
      await Store.Delete(storeName, id);
      try {
        await callbacks.accountDelete(id);
      } catch {}
    },
    [listings, setListings, storeName, callbacks.accountDelete]
  );

  const SaveNewListing = React.useCallback(
    async (newListable: T) => {
      const listingsToOverwrite = listings.filter(
        l =>
          (l.Origin === "localAsync" || l.Origin === "localStorage") &&
          l.Meta().Path == newListable.Path &&
          l.Meta().Name == newListable.Name
      );

      const listing = new Listing<T>(
        {
          Id: newListable.Id || probablyUniqueString(),
          Path: newListable.Path,
          Name: newListable.Name,
          SearchHint: callbacks.getSearchHint(newListable),
          FilterDimensions: callbacks.getFilterDimensions(newListable),
          Link: storeName,
          LastUpdateMs: moment.now()
        },
        "localAsync"
      );

      for (const listingToOverwrite of listingsToOverwrite) {
        await DeleteListing(listingToOverwrite.Meta().Id);
      }

      return await saveListing(listing, newListable);
    },
    [listings]
  );

  const SaveEditedListing = React.useCallback(
    async (listing: Listing<T>, newListable: T) => {
      if (callbacks.editById) {
        const updated = { ...newListable, Id: listing.Meta().Id };
        return saveListing(
          new Listing<T>(makeListing(updated), "localAsync"),
          updated
        );
      }

      const listingsToOverwrite = listings.filter(
        l =>
          l.Meta().Id == listing.Meta().Id ||
          l.Meta().Path + l.Meta().Name ==
            listing.Meta().Path + listing.Meta().Name
      );

      for (const listingToOverwrite of listingsToOverwrite) {
        if (listingToOverwrite.Origin === "account") {
          try {
            await DeleteListing(listingToOverwrite.Meta().Id);
          } catch {}
        }
      }

      if (listing.Origin === "server") {
        newListable.Id = probablyUniqueString();
      }

      return await saveListing(listing, newListable);
    },
    [listings, DeleteListing, saveListing, makeListing, callbacks.editById]
  );

  const GetOrCreateListingById = React.useCallback(
    async (listingId: string, template?: T) => {
      const newItem: T = {
        ...callbacks.createEmptyListing(),
        ...template,
        Id: listingId
      };
      const currentListing = listings.find(l => l.Meta().Id === listingId);

      if (currentListing) {
        return currentListing;
      }

      const newListing = await SaveNewListing(newItem);
      return newListing;
    },
    [callbacks.createEmptyListing, listings, SaveNewListing]
  );

  const GetAllListings = React.useCallback(() => [...listings], [listings]);

  /**
   * Applies every requested update.
   * Logs every rejected update, then rejects if any update failed.
   */
  const UpdateListings = React.useCallback(
    async (updates: ListingUpdate<T>[]) => {
      // TODO(encounter-rename-persistence): SaveEditedListing can delete source
      // account/local representations before the replacement save completes.
      // It also leaves a local listing in the in-memory array before
      // saveListing appends the same object again; storage still has one value
      // because Store.Save overwrites the stable ID. We can replace array entries
      // instead of appending.
      const results = await Promise.allSettled(
        updates.map(update => SaveEditedListing(update.listing, update.value))
      );
      const errorsCount = results
        .filter(result => result.status === "rejected")
        .reduce((count, result: PromiseRejectedResult) => {
          console.error("Listing update error", result.reason);
          return count+1
        }, 0);

      // SaveEditedListing mutates each Knockout-backed Listing in place, so
      // React does not see a new listings value. Copy the array to rebuild
      // consumers such as the path-derived folder tree with the updated meta.
      setListings(currentListings => [...currentListings]);

      if (errorsCount > 0) {
        throw new Error(
            `Could not update ${errorsCount} of ${updates.length} listings.`
          );
      }
    },
    [SaveEditedListing, setListings]
  );

  // Effects
  if (callbacks.signalLoadComplete) {
    React.useEffect(() => {
      if (listings.some(l => l.Origin === "localAsync")) {
        callbacks.signalLoadComplete("localAsync");
      }
      if (listings.some(l => l.Origin === "account")) {
        callbacks.signalLoadComplete("account");
      }
    }, [callbacks.signalLoadComplete, listings]);
  }

  React.useEffect(() => {
    Store.LoadAllAndUpdateIds(storeName, callbacks.createEmptyListing).then(
      async storedListables => {
        if (storedListables.length > 0) {
          const listings = storedListables.map(makeListing);
          AddListings(listings, "localAsync");
        } else {
          callbacks.signalLoadComplete?.("localAsync");
        }
      }
    );
  }, [storeName, callbacks.createEmptyListing]);

  return {
    AddListings,
    DeleteListing,
    SaveNewListing,
    SaveEditedListing,
    UpdateListings,
    GetOrCreateListingById,
    GetAllListings
  } as const;
}

function useSaveListing<T extends Listable>(
  addListing: (newListing: any) => void,
  storeName: string,
  accountRoute: string,
  callbacks: {
    createEmptyListing: () => T;
    accountSave: (listable: T) => any;
    accountDelete: (listableId: string) => any;
    getSearchHint: (listable: T) => string;
    getFilterDimensions: (listable: T) => FilterDimensions;
    editById?: boolean;
    loadingFinished?: (storeName: string, count: number) => void;
  }
) {
  return React.useCallback(
    async (listing: Listing<T>, newListable: T) => {
      newListable.LastUpdateMs = moment.now();
      listing.Meta().Id = newListable.Id;

      if (!callbacks.editById) {
        addListing(listing);
      }

      await Store.Save<T>(storeName, newListable.Id, newListable);
      listing.SetValue(newListable);
      if (callbacks.editById) {
        addListing(listing);
      }

      const saveResult = await callbacks.accountSave(newListable);
      if (!saveResult || listing.Origin === "account") {
        return listing;
      }

      const accountListing = new Listing<T>(
        {
          ...newListable,
          SearchHint: callbacks.getSearchHint(newListable),
          FilterDimensions: callbacks.getFilterDimensions(newListable),
          Link: `/my/${accountRoute}/${newListable.Id}`,
          LastUpdateMs: moment.now()
        },
        "account",
        newListable
      );

      addListing(accountListing);

      return listing;
    },
    [
      addListing,
      storeName,
      accountRoute,
      callbacks.getSearchHint,
      callbacks.getFilterDimensions,
      callbacks.editById
    ]
  );
}

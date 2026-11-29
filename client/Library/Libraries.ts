import * as React from "react";

import axios from "axios";
import * as _ from "lodash";

import { Spell } from "../../common/Spell";
import { Condition } from "../../common/Condition";
import { ReferenceEntry } from "../../common/ReferenceEntry";
import { StatBlock } from "../../common/StatBlock";
import { Account } from "../Account/Account";
import { AccountClient } from "../Account/AccountClient";
import { Store } from "../Utility/Store";
import { SavedEncounter } from "../../common/SavedEncounter";
import { PersistentCharacter } from "../../common/PersistentCharacter";
import { Library, useLibrary } from "./useLibrary";
import { Listable, ListingMeta } from "../../common/Listable";
import {
  ImportOpen5eSpell,
  ImportOpen5eV2StatBlock
} from "../Importers/Open5eImporter";
import { Settings } from "../../common/Settings";
import { Listing } from "./Listing";
import { LoadReferenceConditions } from "./LoadReferenceConditions";
import { CreateReferenceListing } from "./CreateReferenceListing";

export type UpdatePersistentCharacter = (
  persistentCharacterId: string,
  updates: Partial<PersistentCharacter>
) => void;

export const LibraryFriendlyNames = {
  StatBlocks: "Creatures",
  PersistentCharacters: "Characters",
  Encounters: "Encounters",
  Spells: "Spells",
  Conditions: "Conditions",
  Glossary: "Glossary"
};

export const LibraryStoreNames: Record<LibraryType, string> = {
  StatBlocks: Store.StatBlocks,
  PersistentCharacters: Store.PersistentCharacters,
  Encounters: Store.SavedEncounters,
  Spells: Store.Spells,
  Conditions: Store.Conditions,
  Glossary: Store.Glossary
};

export type LibraryType = keyof typeof LibraryFriendlyNames;
export const ReferenceEntryNames = {
  Conditions: "Condition",
  Glossary: "Glossary Entry"
};
export type ReferenceEntryLibrary = keyof typeof ReferenceEntryNames;

export function IsReferenceEntryLibrary(
  library: LibraryType
): library is ReferenceEntryLibrary {
  return library === "Conditions" || library === "Glossary";
}

export function GetDefaultForLibrary(libraryType: LibraryType): Listable {
  if (libraryType === "StatBlocks") {
    return StatBlock.Default();
  }
  if (libraryType === "PersistentCharacters") {
    return PersistentCharacter.Default();
  }
  if (libraryType === "Encounters") {
    return SavedEncounter.Default();
  }
  if (libraryType === "Spells") {
    return Spell.Default();
  }
  if (IsReferenceEntryLibrary(libraryType)) {
    return ReferenceEntry.Default();
  }

  return null;
}

export interface Libraries {
  PersistentCharacters: Library<PersistentCharacter>;
  StatBlocks: Library<StatBlock>;
  Encounters: Library<SavedEncounter>;
  Spells: Library<Spell>;
  Conditions: Library<Condition>;
  Glossary: Library<ReferenceEntry>;
  GlossaryReferenceStatus: "loading" | "ready" | "unavailable";
}

function dummyLibrary<T extends Listable>(): Library<T> {
  return {
    AddListings: () => {},
    DeleteListing: () => Promise.resolve(),
    GetAllListings: () => [],
    GetOrCreateListingById: () => Promise.resolve(null),
    SaveEditedListing: () => Promise.resolve(null),
    SaveNewListing: () => Promise.resolve(null),
    UpdateListings: () => Promise.resolve()
  };
}

export const LibrariesContext = React.createContext<Libraries>({
  StatBlocks: dummyLibrary(),
  Encounters: dummyLibrary(),
  PersistentCharacters: dummyLibrary(),
  Spells: dummyLibrary(),
  Conditions: dummyLibrary(),
  Glossary: dummyLibrary(),
  GlossaryReferenceStatus: "loading"
});

export function useLibraries(
  settings: Settings,
  accountClient: AccountClient,
  allPersistentCharactersLoaded: () => void
): Libraries {
  const isLoadingComplete = React.useRef({
    localAsync: false,
    account: false
  });

  const signalLoadComplete = (loadSource: "localAsync" | "account") => {
    isLoadingComplete.current[loadSource] = true;
    if (
      isLoadingComplete.current.localAsync &&
      isLoadingComplete.current.account
    ) {
      allPersistentCharactersLoaded();
    }
  };

  const PersistentCharacters = useLibrary(
    Store.PersistentCharacters,
    "persistentcharacters",
    {
      createEmptyListing: PersistentCharacter.Default,
      accountSave: accountClient.SavePersistentCharacter,
      accountDelete: accountClient.DeletePersistentCharacter,
      getFilterDimensions: PersistentCharacter.GetFilterDimensions,
      getSearchHint: PersistentCharacter.GetSearchHint,
      signalLoadComplete
    }
  );
  const StatBlocks = useLibrary(Store.StatBlocks, "statblocks", {
    createEmptyListing: StatBlock.Default,
    accountSave: accountClient.SaveStatBlock,
    accountDelete: accountClient.DeleteStatBlock,
    getFilterDimensions: StatBlock.FilterDimensions,
    getSearchHint: StatBlock.GetSearchHint
  });
  const Encounters = useLibrary(Store.SavedEncounters, "encounters", {
    createEmptyListing: SavedEncounter.Default,
    accountSave: accountClient.SaveEncounter,
    accountDelete: accountClient.DeleteEncounter,
    getFilterDimensions: () => ({}),
    getSearchHint: SavedEncounter.GetSearchHint
  });

  const Spells = useLibrary(Store.Spells, "spells", {
    createEmptyListing: Spell.Default,
    accountSave: accountClient.SaveSpell,
    accountDelete: accountClient.DeleteSpell,
    getFilterDimensions: Spell.GetFilterDimensions,
    getSearchHint: Spell.GetSearchHint
  });

  const customConditions = useLibrary(Store.Conditions, "conditions", {
    createEmptyListing: Condition.Default,
    accountSave: accountClient.SaveCondition,
    accountDelete: accountClient.DeleteCondition,
    getFilterDimensions: Condition.GetFilterDimensions,
    getSearchHint: Condition.GetSearchHint,
    editById: true
  });
  const [referenceConditions, setReferenceConditions] = React.useState<
    Listing<Condition>[]
  >([]);
  const customGlossary = useLibrary(Store.Glossary, "glossary", {
    createEmptyListing: ReferenceEntry.Default,
    accountSave: accountClient.SaveGlossaryEntry,
    accountDelete: accountClient.DeleteGlossaryEntry,
    getFilterDimensions: ReferenceEntry.GetFilterDimensions,
    getSearchHint: ReferenceEntry.GetSearchHint,
    editById: true
  });
  const [referenceGlossary, setReferenceGlossary] = React.useState<
    Listing<ReferenceEntry>[] | null
  >(null);

  const libraries: Libraries = {
    StatBlocks,
    PersistentCharacters,
    Encounters,
    Spells,
    Conditions: withReferenceListings(customConditions, referenceConditions),
    Glossary: withReferenceListings(customGlossary, referenceGlossary ?? []),
    GlossaryReferenceStatus: !referenceGlossary
      ? "loading"
      : referenceGlossary.length
      ? "ready"
      : "unavailable"
  };

  React.useEffect(() => {
    preloadSpells(Spells, settings);
    preloadStatBlocks(StatBlocks, settings);

    getAccountOrSampleCharacters(
      accountClient,
      PersistentCharacters,
      libraries,
      signalLoadComplete
    );
  }, []);

  React.useEffect(() => {
    let active = true;
    LoadReferenceConditions().then(conditions => {
      if (active) {
        setReferenceConditions(conditions);
      }
    });
    loadReferenceGlossary().then(entries => {
      if (active) {
        setReferenceGlossary(entries);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return libraries;
}

function withReferenceListings(
  customLibrary: Library<ReferenceEntry>,
  referenceListings: Listing<ReferenceEntry>[]
): Library<ReferenceEntry> {
  return {
    ...customLibrary,
    GetAllListings: () => [
      ...referenceListings,
      ..._.uniqBy(
        _.orderBy(
          customLibrary.GetAllListings(),
          [
            listing => listing.Meta().LastUpdateMs,
            listing => listing.Origin === "account"
          ],
          ["desc", "desc"]
        ),
        listing => listing.Meta().Id
      )
    ]
  };
}

async function loadReferenceGlossary(): Promise<Listing<ReferenceEntry>[]> {
  try {
    const { data } = await axios.get<
      (ReferenceEntry & { SearchAliases?: string })[]
    >("/open5e-glossary/", { timeout: 12000 });
    return data.map(({ SearchAliases, ...entry }) =>
      CreateReferenceListing(entry, SearchAliases)
    );
  } catch {
    return [];
  }
}

async function preloadStatBlocks(
  StatBlocks: Library<StatBlock>,
  settings: Settings
) {
  const enabledSources = _.pickBy(
    settings.PreloadedStatBlockSources,
    isEnabled => isEnabled
  );
  for (const sourceSlug in enabledSources) {
    try {
      const response = await axios.get(`/open5e/${sourceSlug}/`);
      const open5eListings: ListingMeta[] = response.data;
      StatBlocks.AddListings(
        open5eListings,
        ["wotc-srd", "srd-2014", "srd-2024"].includes(sourceSlug)
          ? "open5e"
          : "open5e-additional",
        ImportOpen5eV2StatBlock
      );
    } catch (error) {
      console.warn(`Problem loading StatBlocks from ${sourceSlug}: ${error}`);
    }
  }
}

async function preloadSpells(Spells: Library<Spell>, settings: Settings) {
  const enabledSources = _.pickBy(
    settings.PreloadedSpellSources,
    isEnabled => isEnabled
  );
  for (const sourceSlug in enabledSources) {
    try {
      const response = await axios.get(`/open5e-spells/${sourceSlug}/`);
      const open5eListings: ListingMeta[] = response.data;
      Spells.AddListings(
        open5eListings,
        sourceSlug === "wotc-srd" ? "open5e" : "open5e-additional",
        ImportOpen5eSpell
      );
    } catch (error) {
      console.warn(`Problem loading Spells from ${sourceSlug}: ${error}`);
    }
  }
}

function getAccountOrSampleCharacters(
  accountClient: AccountClient,
  PersistentCharacters: Library<PersistentCharacter>,
  libraries: Libraries,
  signalLoadComplete: (string: "localAsync" | "account") => void
) {
  accountClient.GetAccount(async account => {
    if (!account) {
      const persistentCharacterCount = await Store.Count(
        Store.PersistentCharacters
      );
      if (persistentCharacterCount == 0) {
        getAndAddSamplePersistentCharacters(PersistentCharacters);
      }
      signalLoadComplete("account");
      return;
    }
    if (account.persistentcharacters.length == 0) {
      // Normally useLibrary will only call signalLoadComplete if at least one loaded listing is from the account
      signalLoadComplete("account");
    }

    handleAccountSync(account, accountClient, libraries);
  });
}

const getAndAddSamplePersistentCharacters = (
  persistentCharacterLibrary: Library<PersistentCharacter>
) => {
  axios.get<StatBlock[]>("/sample_players.json").then(response => {
    if (!response) {
      return;
    }
    const statblocks = response.data;
    statblocks.forEach(statBlock => {
      statBlock.Path = "Sample Player Characters";
      const persistentCharacter = PersistentCharacter.Initialize({
        ...StatBlock.Default(),
        ...statBlock
      });
      persistentCharacterLibrary.SaveNewListing(persistentCharacter);
    });
  });
};

const handleAccountSync = (
  account: Account,
  accountClient: AccountClient,
  libraries: Libraries
) => {
  if (account.statblocks) {
    libraries.StatBlocks.AddListings(account.statblocks, "account");
  }

  if (account.persistentcharacters) {
    libraries.PersistentCharacters.AddListings(
      account.persistentcharacters,
      "account"
    );
  }

  if (account.spells) {
    libraries.Spells.AddListings(account.spells, "account");
  }
  if (account.conditions) {
    libraries.Conditions.AddListings(account.conditions, "account");
  }
  if (account.glossary) {
    libraries.Glossary.AddListings(account.glossary, "account");
  }

  if (account.encounters) {
    libraries.Encounters.AddListings(account.encounters, "account");
  }

  setTimeout(
    () => accountClient.SaveAllUnsyncedItems(libraries, () => {}),
    1000
  );
};

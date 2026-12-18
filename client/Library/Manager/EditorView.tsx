import * as React from "react";
import { useState } from "react";
import { Listable } from "../../../common/Listable";
import { ReferenceEntry } from "../../../common/ReferenceEntry";
import { PersistentCharacter } from "../../../common/PersistentCharacter";
import { SavedEncounter } from "../../../common/SavedEncounter";
import { Spell } from "../../../common/Spell";
import { StatBlock } from "../../../common/StatBlock";
import { probablyUniqueString } from "../../../common/Toolbox";
import { SavedEncounterEditor } from "../../StatBlockEditor/SavedEncounterEditor";
import { SpellEditor } from "../../StatBlockEditor/SpellEditor";
import { StatBlockEditor } from "../../StatBlockEditor/StatBlockEditor";
import { ReferenceEntryEditor } from "../Components/ReferenceEntryEditor";
import {
  GetDefaultForLibrary,
  IsReferenceEntryLibrary,
  LibraryType,
  ReferenceEntryNames
} from "../Libraries";
import { Listing } from "../Listing";
import { LibraryManagerProps } from "./LibraryManager";
import { GetListingManagementPolicy } from "../ListingManagementPolicy";
import { ActiveLibrary } from "./ActiveLibrary";

type EditorViewProps = LibraryManagerProps & {
  editorTypeAndTarget: [LibraryType, Listing<Listable>];
  closeEditor: () => void;
};

export function EditorView(props: EditorViewProps) {
  const [editorType, editorTarget] = props.editorTypeAndTarget;
  const [loadedTarget, loadTarget] = useState<Listable | null>(null);
  const defaultListing = GetDefaultForLibrary(editorType);

  React.useEffect(() => {
    editorTarget.GetWithTemplate(defaultListing).then(item => loadTarget(item));
  }, [editorTarget]);

  if (!loadedTarget) {
    return <div>{"Loading " + editorTarget.Meta().Name}</div>;
  }

  const policy = GetListingManagementPolicy(editorType, editorTarget.Origin);
  const saveDraft = (item: Listable) => {
    const library = ActiveLibrary(props.libraries, editorType);
    return policy.edit === "copy"
      ? library.SaveNewListing({ ...item, Id: probablyUniqueString() })
      : library.SaveEditedListing(editorTarget, item);
  };
  const saveAndClose = (item: Listable) => {
    saveDraft(item);
    props.closeEditor();
  };

  if (editorType === "StatBlocks") {
    return RenderStatBlockEditor(
      editorTarget,
      loadedTarget,
      props,
      saveAndClose
    );
  }

  if (editorType === "PersistentCharacters") {
    return RenderPersistentCharacterEditor(loadedTarget, props);
  }

  if (editorType === "Spells") {
    return (
      <SpellEditor
        spell={loadedTarget as Spell}
        onSave={saveAndClose}
        onDelete={props.libraries.Spells.DeleteListing}
        onClose={props.closeEditor}
      />
    );
  }
  if (IsReferenceEntryLibrary(editorType)) {
    const entry = loadedTarget as ReferenceEntry;
    return (
      <ReferenceEntryEditor
        libraryType={editorType}
        entry={
          policy.edit === "copy"
            ? {
                ...ReferenceEntry.Default(),
                Name: `${entry.Name} (Copy)`,
                Description: entry.Description
              }
            : entry
        }
        title={policy.copyTitle ?? `Edit ${ReferenceEntryNames[editorType]}`}
        library={props.libraries[editorType]}
        onSave={saveDraft}
        onClose={props.closeEditor}
      />
    );
  }

  if (editorType === "Encounters") {
    return (
      <SavedEncounterEditor
        savedEncounter={loadedTarget as SavedEncounter}
        onSave={saveAndClose}
        onClose={props.closeEditor}
      />
    );
  }

  return <div>No editor for {editorTarget.Meta().Name}</div>;
}

function RenderStatBlockEditor(
  editorTarget: Listing<Listable>,
  loadedTarget: Listable,
  props: EditorViewProps,
  onSave: (statBlock: StatBlock) => void
) {
  return (
    <StatBlockEditor
      statBlock={loadedTarget as StatBlock}
      editorTarget="library"
      onSave={onSave}
      onDelete={() => {
        props.libraries.StatBlocks.DeleteListing(editorTarget.Meta().Id);
        props.closeEditor();
      }}
      onSaveAsCharacter={statBlock => {
        const persistentCharacter = PersistentCharacter.Initialize(statBlock);
        props.libraries.PersistentCharacters.SaveNewListing(
          persistentCharacter
        );
        props.closeEditor();
      }}
      onSaveAsCopy={statBlock => {
        props.libraries.StatBlocks.SaveNewListing(statBlock);
        props.closeEditor();
      }}
      onClose={props.closeEditor}
    />
  );
}

function RenderPersistentCharacterEditor(
  loadedTarget: Listable,
  props: EditorViewProps
) {
  const persistentCharacter = loadedTarget as PersistentCharacter;
  const hpDown =
    persistentCharacter.StatBlock.HP.Value - persistentCharacter.CurrentHP;
  return (
    <StatBlockEditor
      statBlock={persistentCharacter.StatBlock}
      editorTarget="persistentcharacter"
      onSave={(statBlock: StatBlock) => {
        props.librariesCommander.UpdatePersistentCharacterStatBlockInLibraryAndEncounter(
          persistentCharacter.Id,
          statBlock,
          hpDown
        );
        props.closeEditor();
      }}
      onDelete={() => {
        props.libraries.PersistentCharacters.DeleteListing(
          persistentCharacter.Id
        );
        props.closeEditor();
      }}
      currentListings={props.libraries.PersistentCharacters.GetAllListings()}
      onClose={props.closeEditor}
    />
  );
}

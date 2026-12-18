import * as React from "react";
import { Tabs } from "../../Components/Tabs";
import {
  IsReferenceEntryLibrary,
  LibraryFriendlyNames,
  LibraryType
} from "../Libraries";

const referenceTabs = {
  Spells: LibraryFriendlyNames.Spells,
  Conditions: LibraryFriendlyNames.Conditions,
  Glossary: LibraryFriendlyNames.Glossary
};
const libraryTabs = {
  StatBlocks: LibraryFriendlyNames.StatBlocks,
  PersistentCharacters: LibraryFriendlyNames.PersistentCharacters,
  Encounters: LibraryFriendlyNames.Encounters,
  Reference: "Reference"
};

type ReferenceTab = keyof typeof referenceTabs;

export function LibraryTabs(props: {
  activeTab: LibraryType;
  onChoose: (tab: LibraryType) => void;
}) {
  const { activeTab } = props;
  const referenceActive =
    activeTab === "Spells" || IsReferenceEntryLibrary(activeTab);
  const [lastReferenceTab, setLastReferenceTab] = React.useState<ReferenceTab>(
    referenceActive ? activeTab : "Spells"
  );

  return (
    <>
      <Tabs<keyof typeof libraryTabs>
        optionNamesById={libraryTabs}
        selected={referenceActive ? "Reference" : props.activeTab}
        onChoose={tab =>
          props.onChoose(tab === "Reference" ? lastReferenceTab : tab)
        }
      />
      {referenceActive && (
        <Tabs<ReferenceTab>
          optionNamesById={referenceTabs}
          selected={props.activeTab}
          onChoose={tab => {
            setLastReferenceTab(tab);
            props.onChoose(tab);
          }}
        />
      )}
    </>
  );
}

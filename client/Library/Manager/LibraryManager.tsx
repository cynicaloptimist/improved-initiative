import * as React from "react";
import { useState } from "react";
import { Listable } from "../../../common/Listable";
import { Condition } from "../../../common/Condition";
import { PersistentCharacter } from "../../../common/PersistentCharacter";
import { SavedEncounter } from "../../../common/SavedEncounter";
import { Spell } from "../../../common/Spell";
import { StatBlock } from "../../../common/StatBlock";
import { LibrariesCommander } from "../../Commands/LibrariesCommander";
import { Button } from "../../Components/Button";
import { VerticalResizer } from "../../Layout/VerticalResizer";
import { BuildListingTree } from "../Components/BuildListingTree";
import { ConditionEditor } from "../Components/ConditionEditor";
import { LibraryFilter } from "../Components/LibraryFilter";
import { LibraryTabs } from "../Components/LibraryTabs";
import { PaneHeader } from "../Components/PaneHeader";
import { FilterCache } from "../FilterCache";
import { Libraries, LibraryType } from "../Libraries";
import { Listing } from "../Listing";
import { ActiveLibrary } from "./ActiveLibrary";
import { EditorView } from "./EditorView";
import { LibraryManagerRow } from "./LibraryManagerRow";
import { SelectedItemsManager } from "./SelectedItemsManager";
import { Selection, useSelection } from "./useSelection";
import { ListingSelectionContext } from "./ListingSelectionContext";

export type LibraryManagerProps = {
  librariesCommander: LibrariesCommander;
  libraries: Libraries;
  closeManager: () => void;
  initialPane?: LibraryType;
};

export function LibraryManager(props: LibraryManagerProps): JSX.Element {
  const [activeTab, setActiveTab] = useState<LibraryType>(
    props.initialPane || "StatBlocks"
  );
  const [leftColumnWidth, setLeftColumnWidth] = useState(500);
  const [centerColumnWidth, setCenterColumnWidth] = useState(600);
  const selectionsByTab: Record<LibraryType, Selection<Listing<Listable>>> = {
    StatBlocks: useSelection<Listing<StatBlock>>(),
    PersistentCharacters: useSelection<Listing<PersistentCharacter>>(),
    Encounters: useSelection<Listing<SavedEncounter>>(),
    Spells: useSelection<Listing<Spell>>(),
    Conditions: useSelection<Listing<Condition>>()
  };
  const selection = selectionsByTab[activeTab];

  const [editorTypeAndTarget, setEditorTypeAndTarget] = useState<
    [LibraryType, Listing<Listable>] | null
  >(null);
  const [newCondition, setNewCondition] = useState<Condition | null>(null);

  const setEditorTarget = React.useCallback(
    (target: Listing<Listable>) => {
      setNewCondition(null);
      setEditorTypeAndTarget([activeTab, target]);
    },
    [activeTab]
  );

  return (
    <ListingSelectionContext.Provider value={selection}>
      <div className="c-library-manager">
        <div className="left-column" style={{ width: leftColumnWidth }}>
          <PaneHeader
            title="Library Manager"
            fontAwesomeIcon="book-open"
            buttons={
              <Button
                additionalClassNames="button--close"
                fontAwesomeIcon="times"
                onClick={props.closeManager}
                tooltip="Close Library Manager"
              />
            }
          />
          <LibraryTabs
            activeTab={activeTab}
            onChoose={tab => setActiveTab(tab)}
          />
          {activeTab === "Conditions" && (
            <Button
              text="New Condition"
              fontAwesomeIcon="plus"
              onClick={() => {
                setEditorTypeAndTarget(null);
                setNewCondition(Condition.Default());
              }}
            />
          )}
          <LibraryManagerListings
            key={activeTab}
            activeTab={activeTab}
            listings={ActiveLibrary(
              props.libraries,
              activeTab
            ).GetAllListings()}
            setEditorTarget={setEditorTarget}
          />
        </div>
        <VerticalResizer
          adjustWidth={offset =>
            setLeftColumnWidth(leftColumnWidth + offset * 2)
          }
        />
        <div
          className="c-library-manager__center"
          style={{ width: centerColumnWidth }}
        >
          <SelectedItemsManager
            key={activeTab}
            activeTab={activeTab}
            libraries={props.libraries}
            editListing={setEditorTarget}
          />
        </div>
        <VerticalResizer
          adjustWidth={offset =>
            setCenterColumnWidth(centerColumnWidth + offset * 2)
          }
        />
        <div className="c-library-manager__editor">
          {newCondition && (
            <ConditionEditor
              key={newCondition.Id}
              condition={newCondition}
              title="New Condition"
              library={props.libraries.Conditions}
              onClose={() => setNewCondition(null)}
            />
          )}
          {editorTypeAndTarget && (
            <EditorView
              key={editorTypeAndTarget[1].Meta().Id}
              editorTypeAndTarget={editorTypeAndTarget}
              closeEditor={() => setEditorTypeAndTarget(null)}
              {...props}
            />
          )}
        </div>
      </div>
    </ListingSelectionContext.Provider>
  );
}

function LibraryManagerListings(props: {
  activeTab: LibraryType;
  listings: Listing<Listable>[];
  setEditorTarget: (item: Listing<any>) => void;
}) {
  const [filter, setFilter] = React.useState("");
  const [renderedListingCount, setRenderedListingCount] = useState(100);

  const filterCache = React.useRef(new FilterCache(props.listings)).current;
  filterCache.UpdateIfItemsChanged(props.listings);

  const filteredListings = filterCache.GetFilteredEntries(filter);

  const listingTree = BuildListingTree(
    listing => (
      <LibraryManagerRow
        key={listing.Meta().Id}
        listing={listing}
        editAsCopy={
          props.activeTab === "Conditions" && listing.Origin === "server"
        }
        setEditorTarget={props.setEditorTarget}
      />
    ),
    { groupFn: l => ({ key: l.Meta().Path }) },
    filteredListings
  );

  const truncatedListingTree = listingTree.slice(0, renderedListingCount);

  return (
    <div className="library">
      <div className="search-controls">
        <LibraryFilter applyFilterFn={setFilter} />
      </div>
      <ul
        className="listings zebra-stripe"
        onScroll={scrollEvent =>
          handleListingsScroll(scrollEvent, () =>
            setRenderedListingCount(renderedListingCount + 100)
          )
        }
      >
        {truncatedListingTree}
      </ul>
    </div>
  );
}

function handleListingsScroll(
  scrollEvent: React.UIEvent<HTMLUListElement>,
  increaseListingsLimit: () => void
) {
  const target = scrollEvent.target as HTMLUListElement;
  const isScrolledToBottom =
    target.offsetHeight + target.scrollTop > target.scrollHeight - 10;
  if (isScrolledToBottom) {
    increaseListingsLimit();
  }
}

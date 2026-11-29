import * as React from "react";
import { ReferenceEntry } from "../../common/ReferenceEntry";
import { ReferenceEntryDetails } from "../Library/Components/ReferenceEntryDetails";
import { Listing } from "../Library/Listing";
import { useAsyncListing } from "../Utility/useAsyncListing";
import { PromptProps } from "./PendingPrompts";

export function GlossaryListingPrompt(
  listing: Listing<ReferenceEntry>
): PromptProps<Record<string, never>> {
  return {
    autoFocusSelector: ".prompt__close",
    children: <GlossaryListing listing={listing} />,
    initialValues: {},
    onSubmit: () => true
  };
}

function GlossaryListing(props: { listing: Listing<ReferenceEntry> }) {
  const [entry, loading] = useAsyncListing(props.listing);
  if (loading || !entry) {
    return <p>{loading ? "Loading…" : "Could not load glossary entry."}</p>;
  }

  return (
    <div className="p-glossary-reference">
      <ReferenceEntryDetails entry={entry} />
    </div>
  );
}

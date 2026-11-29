import * as React from "react";
import { Condition } from "../../common/Condition";
import { Listing } from "../Library/Listing";
import { ConditionDetails } from "../Library/Components/ConditionDetails";
import { useAsyncListing } from "../Utility/useAsyncListing";
import { PromptProps } from "./PendingPrompts";

export function ConditionListingPrompt(
  listing: Listing<Condition>
): PromptProps<Record<string, never>> {
  return {
    autoFocusSelector: ".prompt__close",
    children: <ConditionListing listing={listing} />,
    initialValues: {},
    onSubmit: () => true
  };
}

function ConditionListing(props: { listing: Listing<Condition> }) {
  const [condition, loading] = useAsyncListing(props.listing);

  if (loading || !condition) {
    return <p>{loading ? "Loading…" : "Could not load condition."}</p>;
  }

  return (
    <div className="p-condition-reference">
      <div>
        <ConditionDetails condition={condition} />
      </div>
    </div>
  );
}

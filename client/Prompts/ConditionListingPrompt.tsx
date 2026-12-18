import * as React from "react";
import { Condition } from "../../common/Condition";
import { SubmitButton } from "../Components/Button";
import { Listing } from "../Library/Listing";
import { ReferenceEntryDetails } from "../Library/Components/ReferenceEntryDetails";
import { useAsyncListing } from "../Utility/useAsyncListing";
import { useSubscription } from "../Combatant/linkComponentToObservables";
import { CombatantCommander } from "../Commands/CombatantCommander";
import { PromptProps } from "./PendingPrompts";

export function ConditionListingPrompt(
  listing: Listing<Condition>,
  commander?: CombatantCommander
): PromptProps<Record<string, never>> {
  return {
    autoFocusSelector: ".prompt__close",
    children: <ConditionListing listing={listing} commander={commander} />,
    initialValues: {},
    onSubmit: () => commander?.ApplyCondition(listing.Meta().Name) ?? true
  };
}

function ConditionListing(props: {
  listing: Listing<Condition>;
  commander?: CombatantCommander;
}) {
  const [condition, loading] = useAsyncListing(props.listing);

  if (loading || !condition) {
    return <p>{loading ? "Loading…" : "Could not load condition."}</p>;
  }

  return (
    <div className="p-condition-reference">
      <div>
        <ReferenceEntryDetails entry={condition} />
        {props.commander && <ApplyConditionButton commander={props.commander} />}
      </div>
    </div>
  );
}

function ApplyConditionButton(props: { commander: CombatantCommander }) {
  const hasTargets = useSubscription(props.commander.HasSelected);
  return (
    <SubmitButton
      text="Apply Condition"
      disabled={!hasTargets}
      tooltip={
        hasTargets ? undefined : "Select a combatant to apply this condition."
      }
    />
  );
}

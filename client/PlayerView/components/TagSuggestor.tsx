import { Formik, FormikProps } from "formik";
import * as React from "react";
import { TagState } from "../../../common/CombatantState";
import { PlayerViewCombatantState } from "../../../common/PlayerViewCombatantState";
import { EndOfTurn, StartOfTurn } from "../../Combatant/Tag";
import {
  GetConditionNames,
  useReferenceConditions
} from "../../Library/LoadReferenceConditions";
import { TagModel, TagPromptComponent } from "../../Prompts/TagPrompt";

export function TagSuggestor(props: TagSuggestorProps) {
  const referenceConditions = useReferenceConditions();

  const applyTag = (model: TagModel) => {
    if (model.tagText.length == 0) {
      return;
    }

    if (model.tagDuration) {
      // If tag is set to expire at the end of the current combatant's turn in one round,
      // we need to add a grace round so it doesn't end immediately at the end of this turn.
      const timingKeyedCombatantIsActive =
        model.tagTimingId == props.activeCombatantId;
      const durationGraceRound =
        timingKeyedCombatantIsActive && model.tagTiming == EndOfTurn ? 1 : 0;

      const tagState: TagState = {
        Text: model.tagText,
        DurationCombatantId: model.tagTimingId,
        DurationRemaining: model.tagDuration + durationGraceRound,
        DurationTiming: model.tagTiming
      };

      props.onApply(tagState);
    } else {
      const tagState: TagState = {
        Text: model.tagText,
        DurationCombatantId: "",
        DurationRemaining: 0,
        DurationTiming: null
      };
      props.onApply(tagState);
    }
  };

  return (
    <Formik<TagModel>
      initialValues={{
        tagText: "",
        tagTimingId: props.activeCombatantId,
        tagTiming: StartOfTurn,
        useDuration: false,
        tagHidden: false
      }}
      onSubmit={applyTag}
    >
      {(form: FormikProps<TagModel>) => (
        <form className="tag-suggestion" onSubmit={form.handleSubmit}>
          <TagPromptComponent
            targetDisplayNames={props.targetCombatant.Name}
            combatantNamesById={props.combatantNamesById}
            encounterIsActive={() => props.activeCombatantId != null}
            availableConditionNames={GetConditionNames(referenceConditions)}
          />
        </form>
      )}
    </Formik>
  );
}

export type ApplyTagCallback = (tagState: TagState) => void;

interface TagSuggestorProps {
  targetCombatant: PlayerViewCombatantState;
  activeCombatantId: string;
  combatantNamesById: { [combatantId: string]: string };
  onApply: ApplyTagCallback;
}

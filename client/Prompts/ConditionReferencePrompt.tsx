import * as React from "react";
import { Conditions2025 } from "../Rules/Conditions";

import { PromptProps } from "./PendingPrompts";

export function ConditionReferencePrompt(
  conditionName: string
): PromptProps<object> | null {
  const name = conditionName.toLowerCase();
  const bundledName = Object.keys(Conditions2025).find(
    condition => condition.toLowerCase() === name
  );
  if (!bundledName) {
    return null;
  }
  return {
    children: (
      <div className="p-condition-reference">
        <div>
          <h3>{bundledName}</h3>
          <div
            dangerouslySetInnerHTML={{
              __html: Conditions2025[bundledName]
            }}
          />
        </div>
      </div>
    ),
    autoFocusSelector: "button",
    initialValues: {},
    onSubmit: () => true
  };
}

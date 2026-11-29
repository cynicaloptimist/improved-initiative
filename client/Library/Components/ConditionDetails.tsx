import * as React from "react";
import { ReactMarkdown } from "react-markdown/lib/react-markdown";
import { Condition } from "../../../common/Condition";

export function ConditionDetails(props: { condition: Condition }): JSX.Element {
  const { condition } = props;
  return (
    <div className="c-condition-details">
      <h3>{condition.Name}</h3>
      {condition.Source && <small>{condition.Source}</small>}
      <ReactMarkdown skipHtml>{condition.Description}</ReactMarkdown>
    </div>
  );
}

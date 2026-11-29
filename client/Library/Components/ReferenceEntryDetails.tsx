import * as React from "react";
import { ReactMarkdown } from "react-markdown/lib/react-markdown";
import { ReferenceEntry } from "../../../common/ReferenceEntry";

export function ReferenceEntryDetails(props: {
  entry: ReferenceEntry;
}): JSX.Element {
  const { entry } = props;
  return (
    <div className="c-reference-entry-details">
      <h3>{entry.Name}</h3>
      {entry.Source && <small>{entry.Source}</small>}
      <ReactMarkdown skipHtml>
        {formatRuleTables(entry.Description)}
      </ReactMarkdown>
    </div>
  );
}

// Open5e's rule descriptions use pipe tables. Render them as labeled lists so
// each row can wrap in a narrow preview or prompt.
function formatRuleTables(description: string): string {
  return description.replace(
    /^\|(.+)\|\r?\n\|(?:[ \t]*:?-+:?[ \t]*\|)+\r?\n((?:^\|.+\|(?:\r?\n|$))+)/gm,
    (_, header: string, rows: string) => {
      const columns = header.split("|").map(column => column.trim());
      return (
        rows
          .trimEnd()
          .split(/\r?\n/)
          .map(row => {
            const [label, ...values] = row
              .slice(1, -1)
              .split("|")
              .map(cell => cell.trim());
            const details = values.map(
              (value, index) => `${columns[index + 1]}: ${value}`
            );
            return `- **${label}** — ${details.join("; ")}`;
          })
          .join("\n") + "\n\n"
      );
    }
  );
}

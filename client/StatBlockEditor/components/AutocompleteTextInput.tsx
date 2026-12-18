import * as Awesomplete from "awesomplete";

import { Field, FieldProps } from "formik";
import * as _ from "lodash";
import * as React from "react";

class InnerAwesomeplete extends React.Component<{
  fieldName: string;
  options: string[];
  fieldProps: FieldProps<any>;
  autoFocus?: boolean;
}> {
  private inputField: HTMLInputElement | null;
  private autocomplete: Awesomplete;

  public componentDidMount() {
    if (!this.inputField) {
      return;
    }
    this.autocomplete = new Awesomplete(this.inputField, {
      list: this.props.options,
      minChars: 1,
      item(this: Awesomplete, suggestion, input, index?: number) {
        const option = document.createElement("li");
        option.id = `${this.ul.id}_item_${index}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");

        const label = String(suggestion);
        const match = input.trim();
        if (!match) {
          option.textContent = label;
          return option;
        }

        const parts = label.split(new RegExp(`(${_.escapeRegExp(match)})`, "gi"));
        parts.forEach((part, index) => {
          if (index % 2 === 0) {
            option.appendChild(document.createTextNode(part));
          } else {
            const highlight = document.createElement("mark");
            highlight.textContent = part;
            option.appendChild(highlight);
          }
        });
        return option;
      }
    });

    this.inputField.addEventListener("awesomplete-select", (event: any) => {
      this.props.fieldProps.form.setFieldValue(
        this.props.fieldName,
        event.text.value
      );
      event.preventDefault();
      this.autocomplete.close();
    });

    if (this.props.autoFocus) {
      this.inputField.focus();
    }
  }

  public componentDidUpdate(previousProps: Readonly<typeof this.props>) {
    if (
      this.autocomplete &&
      !_.isEqual(previousProps.options, this.props.options)
    ) {
      this.autocomplete.list = this.props.options;
    }
  }

  public render() {
    return (
      <input
        {...this.props.fieldProps.field}
        type="text"
        ref={i => (this.inputField = i)}
      />
    );
  }
}

export function AutocompleteTextInput(props: {
  fieldName: string;
  options: string[];
  autoFocus?: boolean;
}) {
  return (
    <Field name={props.fieldName}>
      {fieldProps => <InnerAwesomeplete {...props} fieldProps={fieldProps} />}
    </Field>
  );
}

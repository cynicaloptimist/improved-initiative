import * as React from "react";
import { Field, Form, Formik } from "formik";
import { Condition } from "../../../common/Condition";
import { Button } from "../../Components/Button";
import { Listing } from "../Listing";
import { Library } from "../useLibrary";

export function ConditionEditor(props: {
  condition: Condition;
  title: string;
  library: Library<Condition>;
  listing?: Listing<Condition>;
  onClose: () => void;
}): JSX.Element {
  return (
    <Formik
      initialValues={props.condition}
      onSubmit={async (values, { setStatus }) => {
        const condition = {
          ...values,
          Name: values.Name.trim(),
          Path: values.Path.trim(),
          Description: values.Description.trim()
        };
        if (!condition.Name) {
          return;
        }
        const duplicate = props.library.GetAllListings().some(listing => {
          const meta = listing.Meta();
          return (
            listing.Origin !== "server" &&
            meta.Id !== condition.Id &&
            meta.Name.toLowerCase() === condition.Name.toLowerCase() &&
            meta.Path.toLowerCase() === condition.Path.toLowerCase()
          );
        });
        if (duplicate) {
          setStatus(
            "A custom condition with this name already exists in this folder."
          );
          return;
        }
        try {
          if (props.listing) {
            await props.library.SaveEditedListing(props.listing, condition);
          } else {
            await props.library.SaveNewListing(condition);
          }
          props.onClose();
        } catch {
          setStatus("Could not save condition. Try again.");
        }
      }}
    >
      {({ isSubmitting, status, values }) => (
        <Form className="c-condition-editor">
          <h3>{props.title}</h3>
          <label htmlFor="condition-name">Name</label>
          <Field id="condition-name" name="Name" required autoFocus />
          <label htmlFor="condition-folder">Folder</label>
          <Field id="condition-folder" name="Path" />
          <label htmlFor="condition-description">Description</label>
          <Field
            id="condition-description"
            name="Description"
            as="textarea"
            rows={8}
          />
          {status && <p role="alert">{status}</p>}
          <div>
            <Button
              text="Cancel"
              onClick={props.onClose}
              disabled={isSubmitting}
            />
            <Button
              text="Save"
              type="submit"
              disabled={isSubmitting || !values.Name.trim()}
            />
          </div>
        </Form>
      )}
    </Formik>
  );
}

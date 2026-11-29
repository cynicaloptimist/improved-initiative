import * as React from "react";
import { Field, Form, Formik } from "formik";
import { ReferenceEntry } from "../../../common/ReferenceEntry";
import { Button } from "../../Components/Button";
import { ReferenceEntryLibrary, ReferenceEntryNames } from "../Libraries";
import { GetListingManagementPolicy } from "../ListingManagementPolicy";
import { Library } from "../useLibrary";

export function ReferenceEntryEditor(props: {
  entry: ReferenceEntry;
  libraryType: ReferenceEntryLibrary;
  title: string;
  library: Library<ReferenceEntry>;
  onSave: (entry: ReferenceEntry) => Promise<unknown>;
  onClose: () => void;
}): JSX.Element {
  const entryName = ReferenceEntryNames[props.libraryType].toLowerCase();
  return (
    <Formik
      initialValues={props.entry}
      onSubmit={async (values, { setStatus }) => {
        const entry = {
          ...values,
          Name: values.Name.trim(),
          Path: values.Path.trim(),
          Description: values.Description.trim()
        };
        if (!entry.Name) {
          return;
        }
        const duplicate = props.library.GetAllListings().some(listing => {
          const meta = listing.Meta();
          return (
            GetListingManagementPolicy(props.libraryType, listing.Origin)
              .edit === "edit" &&
            meta.Id !== entry.Id &&
            meta.Name.toLowerCase() === entry.Name.toLowerCase() &&
            meta.Path.toLowerCase() === entry.Path.toLowerCase()
          );
        });
        if (duplicate) {
          setStatus(
            `A custom ${entryName} with this name already exists in this folder.`
          );
          return;
        }
        try {
          await props.onSave(entry);
          props.onClose();
        } catch {
          setStatus(`Could not save ${entryName}. Try again.`);
        }
      }}
    >
      {({ isSubmitting, status, values }) => (
        <Form className="c-reference-entry-editor">
          <h3>{props.title}</h3>
          <label htmlFor="reference-entry-name">Name</label>
          <Field id="reference-entry-name" name="Name" required autoFocus />
          <label htmlFor="reference-entry-folder">Folder</label>
          <Field id="reference-entry-folder" name="Path" />
          <label htmlFor="reference-entry-description">Description</label>
          <Field
            id="reference-entry-description"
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

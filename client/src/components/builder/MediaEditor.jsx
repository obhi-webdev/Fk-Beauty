
import { useState as usePickerState } from "react";
import MediaPicker from "../media/MediaPicker";
import { ImagePlus as MediaPickerIcon } from "lucide-react";

import { Plus, Trash2 } from "lucide-react";
import { Field, SelectField } from "./EditorFields";

function OriginalMediaEditor({
  media = [],
  onChange,
  limit = 15,
}) {
  function update(index, field, value) {
    onChange(media.map((item, i) =>
      i === index
        ? { ...item, [field]: value }
        : item
    ));
  }

  return (
    <div className="ms-media-editor">

      {media.map((item, index) => (
        <div className="ms-media-item" key={index}>

          <div className="ms-editor-row">
            <strong>Media {index + 1}</strong>

            <button
              type="button"
              className="ms-icon-btn"
              aria-label="Remove media"
              onClick={() => onChange(
                media.filter((_, i) => i !== index)
              )}
            >
              <Trash2 size={17} />
            </button>
          </div>

          <SelectField
            label="Media Type"
            value={item.type}
            options={["image", "video"]}
            onChange={value => update(index, "type", value)}
          />

          <Field
            label="Media URL (HTTPS)"
            type="url"
            value={item.url}
            maxLength={2048}
            onChange={value => update(index, "url", value)}
            placeholder="https://..."
          />

          <Field
            label="Alternative Text"
            value={item.alt}
            maxLength={250}
            onChange={value => update(index, "alt", value)}
          />

        </div>
      ))}

      <button
        type="button"
        className="ms-secondary-btn"
        disabled={media.length >= limit}
        onClick={() => onChange([
          ...media,
          { type: "image", url: "", alt: "" },
        ])}
      >
        <Plus size={16} />
        Add Media
      </button>

    </div>
  );
}


export default function MediaEditor(props) {
  const [pickerOpen, setPickerOpen] =
    usePickerState(false);

  const media = props.media || [];
  const limit = props.limit ?? 15;

  return (
    <>
      <button
        type="button"
        className="ml-btn ml-primary"
        style={{
          width: "100%",
          marginBottom: 12,
        }}
        disabled={media.length >= limit}
        onClick={() => setPickerOpen(true)}
      >
        <MediaPickerIcon size={17} />
        Select from Media Library
      </button>

      <OriginalMediaEditor {...props} />

      {pickerOpen && (
        <MediaPicker
          onClose={() => setPickerOpen(false)}
          onSelect={item => {
            if (media.length < limit) {
              props.onChange([
                ...media,
                {
                  ...item,
                  alt: (item.alt || "").slice(0, 250),
                },
              ]);
            }
          }}
        />
      )}
    </>
  );
}

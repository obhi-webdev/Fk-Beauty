import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import MediaLibrary from "./MediaLibrary";

export default function MediaPicker({
  onSelect,
  onClose,
}) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="ml-picker"
      aria-labelledby="ml-picker-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="ml-picker-header">

        <div>
          <h2 id="ml-picker-title">
            Select Media
          </h2>
          <p>Choose existing media or upload a new file.</p>
        </div>

        <button
          className="ml-btn"
          onClick={onClose}
          aria-label="Close media picker"
        >
          <X size={21} />
        </button>

      </div>

      <MediaLibrary
        picker
        onSelect={item => {
          onSelect(item);
          onClose();
        }}
      />

    </dialog>
  );
}

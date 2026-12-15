import { useState } from 'react';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function ImageUploader({
  file,
  onFile,
  onError,
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  onError: (message: string) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  function accept(next: File) {
    if (next.size > MAX_BYTES) {
      onError('Image must be less than 5MB');
      return;
    }
    if (!TYPES.includes(next.type)) {
      onError('Please upload a PNG, JPG, or WebP image');
      return;
    }
    onFile(next);
    const reader = new FileReader();
    reader.onload = () => setPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(next);
  }

  return (
    <div
      className={`image-upload-area${drag ? ' drag-over' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDrag(false);
        const dropped = event.dataTransfer.files[0];
        if (dropped) accept(dropped);
      }}
    >
      <input
        id="custom-image"
        className="sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => {
          const next = event.target.files?.[0];
          if (next) accept(next);
        }}
      />
      {preview && file ? (
        <div className="image-preview">
          <img src={preview} alt="Invitation preview" />
          <button
            type="button"
            className="remove-image-btn"
            aria-label="Remove image"
            onClick={() => {
              onFile(null);
              setPreview(null);
            }}
          >
            ✕
          </button>
        </div>
      ) : (
        <label htmlFor="custom-image" className="upload-placeholder">
          <div className="upload-icon" aria-hidden="true">
            ↑
          </div>
          <p>Click or drag to upload your invitation image</p>
          <span className="upload-hint">PNG, JPG, or WebP (max 5MB)</span>
        </label>
      )}
    </div>
  );
}

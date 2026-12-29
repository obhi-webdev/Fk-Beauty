import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CloudUpload,
  Search,
  Image as ImageIcon,
  Film,
  Copy,
  Check,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

import { mediaApi } from "../../services/media";

const MB = 1024 * 1024;

const allowed = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
];

const formatSize = bytes =>
  bytes >= MB
    ? `${(bytes / MB).toFixed(2)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;

export default function MediaLibrary({
  onSelect,
  picker = false,
}) {
  const [media, setMedia] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [revision, setRevision] = useState(0);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentFile, setCurrentFile] = useState("");
  const [queue, setQueue] = useState("");

  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");

  const fileInput = useRef(null);
  const uploadLock = useRef(false);

  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      if (!active) return;

      setLoading(true);
      try {
        const data = await mediaApi.list({
          search,
          type,
          page,
          limit: 24,
        });

        if (!active) return;

        setMedia(data.media);
        setStats(data.stats);
        setTotalPages(data.pagination.totalPages);

        if (page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages);
        }

      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load media"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, type, page, revision]);

  function refresh() {
    setRevision(value => value + 1);
  }

  async function uploadFiles(files) {
    if (uploadLock.current) return;

    const allFiles = Array.from(files || []);

    if (!allFiles.length) return;

    if (allFiles.length > 10) {
      setError("Select a maximum of 10 files at a time.");
      return;
    }

    uploadLock.current = true;

    setUploading(true);
    setError("");
    setNotice("");

    let success = 0;
    const failed = [];

    try {
      for (let i = 0; i < allFiles.length; i++) {
        const file = allFiles[i];

        setQueue(`${i + 1} / ${allFiles.length}`);
        setCurrentFile(file.name);
        setProgress(0);

        try {
          if (!allowed.includes(file.type)) {
            throw new Error("Unsupported format");
          }

          const maxSize =
            file.type === "video/mp4"
              ? 50 * MB
              : 10 * MB;

          if (!file.size || file.size > maxSize) {
            throw new Error("Invalid file size");
          }

          await mediaApi.upload(
            file,
            setProgress
          );

          success++;

        } catch (err) {
          failed.push(
            `${file.name}: ${
              err.response?.data?.message ||
              err.message
            }`
          );
        }
      }

      if (success) {
        setNotice(
          `${success} file(s) uploaded successfully`
        );

        setPage(1);
        setSearch("");
        setType("all");
        refresh();
      }

      if (failed.length) {
        setError(failed.join("\n"));
      }

    } finally {
      uploadLock.current = false;
      setUploading(false);
      setCurrentFile("");
      setProgress(0);
      setQueue("");

      if (fileInput.current) {
        fileInput.current.value = "";
      }
    }
  }

  async function copyUrl(item) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopied(item._id);
      setNotice("Media URL copied");

    } catch {
      setError("Unable to copy URL");
    }
  }

  return (
    <div className="ml-library">

      {!picker && (
        <div className="ml-heading">
          <div>
            <h1>Media Library</h1>
            <p>Manage your images and videos.</p>
          </div>

          <button type="button"
            className="ml-btn ml-primary"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
          >
            <CloudUpload size={18} />
            Upload Media
          </button>
        </div>
      )}

      {!picker && (
        <div className="ml-stats">
          {[
            ["Total Media", stats.total || 0],
            ["Images", stats.images || 0],
            ["Videos", stats.videos || 0],
            ["Storage", formatSize(stats.totalSize || 0)],
          ].map(([label, value]) => (
            <div className="ml-stat" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,video/mp4"
        multiple
        hidden
        disabled={uploading}
        onChange={e => uploadFiles(e.target.files)}
      />

      <div
        className={
          `ml-dropzone ${dragging ? "is-dragging" : ""}`
        }

        onDragOver={e => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}

        onDragLeave={() => setDragging(false)}

        onDrop={e => {
          e.preventDefault();
          setDragging(false);
          uploadFiles(e.dataTransfer.files);
        }}
      >
        {uploading ? (
          <div className="ml-upload-progress">

            <LoaderCircle
              className="ms-spinner"
              size={30}
            />

            <strong>Uploading {queue}</strong>

            <p>{currentFile}</p>

            <progress
              max="100"
              value={progress}
            />

            <span>
              {progress === 100
                ? "Upload completed"
                : progress >= 95
                  ? "Verifying and registering media..."
                  : progress < 5
                    ? "Authorizing secure upload..."
                    : `Uploading to ImageKit... ${progress}%`}
            </span>

          </div>
        ) : (
          <>
            <CloudUpload size={38} strokeWidth={1.5} />

            <strong>Drag & drop your files here</strong>

            <p>
              JPG, PNG, WebP — 10 MB
              {" · "}
              MP4 — 50 MB
            </p>

            <button type="button"
              className="ml-btn"
              onClick={() => fileInput.current?.click()}
            >
              Browse Files
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="ml-error" role="alert">
          {error}
          <button type="button"
            className="ml-btn"
            onClick={() => setError("")}
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="ml-notice" role="status">
          {notice}
        </div>
      )}

      <div className="ml-toolbar">

        <div className="ml-search">
          <Search size={17} />

          <input
            placeholder="Search media..."
            maxLength={100}
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          value={type}
          aria-label="Media type"
          onChange={e => {
            setType(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Media</option>
          <option value="image">Images</option>
          <option value="video">Videos</option>
        </select>

        <button type="button"
          className="ml-btn"
          onClick={refresh}
          disabled={loading}
          aria-label="Refresh media"
        >
          <RefreshCw size={16} />
        </button>

      </div>

      {loading ? (
        <div className="ml-empty">
          <LoaderCircle
            className="ms-spinner"
            size={28}
          />
          Loading media...
        </div>
      ) : !media.length ? (
        <div className="ml-empty">
          <ImageIcon size={44} strokeWidth={1.3} />
          <strong>No media found</strong>
          <span>Upload images or videos to get started.</span>
        </div>
      ) : (
        <div className="ml-grid">

          {media.map(item => (
            <article
              className="ml-card"
              key={item._id}
            >

              <div className="ml-preview">

                {item.type === "video" ? (
                  <video
                    src={item.url}
                    poster={item.thumbnailUrl || undefined}
                    controls
                    preload="none"
                    playsInline
                  />
                ) : (
                  <img
                    src={item.url}
                    alt={item.originalName}
                    loading="lazy"
                  />
                )}

              </div>

              <div className="ml-card-body">

                <strong title={item.originalName}>
                  {item.originalName}
                </strong>

                <div className="ml-meta">

                  {item.type === "video"
                    ? <Film size={14} />
                    : <ImageIcon size={14} />}

                  <span>{formatSize(item.size)}</span>

                </div>

                <div className="ml-card-actions">

                  <button type="button"
                    className="ml-btn"
                    onClick={() => copyUrl(item)}
                  >
                    {copied === item._id
                      ? <Check size={14} />
                      : <Copy size={14} />}

                    {copied === item._id
                      ? "Copied"
                      : "Copy URL"}
                  </button>

                  {onSelect && (
                    <button type="button"
                      className="ml-btn ml-primary"
                      disabled={uploading}
                      onClick={() => onSelect({
                        type: item.type,
                        url: item.url,
                        alt: item.alt || item.originalName,
                      })}
                    >
                      Select
                    </button>
                  )}

                </div>

              </div>

            </article>
          ))}

        </div>
      )}

      <div className="ml-pagination">

        <button type="button"
          className="ml-btn"
          disabled={page <= 1 || loading}
          onClick={() => setPage(value => value - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </button>

        <span>{page} / {totalPages}</span>

        <button type="button"
          className="ml-btn"
          disabled={page >= totalPages || loading}
          onClick={() => setPage(value => value + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </button>

      </div>

    </div>
  );
}

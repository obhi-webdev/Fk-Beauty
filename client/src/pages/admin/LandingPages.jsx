import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

import {
  Plus,
  Search,
  PanelsTopLeft,
  Globe,
  FileText,
  Archive,
  Copy,
  Pencil,
  RotateCcw,
  LoaderCircle,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";

import { landingPages } from "../../services/landingPages";

const emptyStats = {
  total: 0,
  published: 0,
  draft: 0,
  archived: 0,
};

function generateSlug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "");
}

function errorMessage(error) {
  return error.response?.data?.message
    || error.message
    || "Something went wrong";
}

export default function LandingPages() {
  const navigate = useNavigate();
  const [pages, setPages] = useState([]);
  const [stats, setStats] = useState(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [pageNumber, setPageNumber] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [revision, setRevision] = useState(0);

  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      if (!active) return;

      setLoading(true);
      setError("");

      try {
        const data = await landingPages.list({
          search,
          status,
          page: pageNumber,
          limit: 12,
        });

        if (!active) return;

        setPages(data.pages);
        setStats(data.stats);
        setTotalPages(data.pagination.totalPages);

        if (
          data.pagination.totalPages > 0 &&
          pageNumber > data.pagination.totalPages
        ) {
          setPageNumber(data.pagination.totalPages);
        }

      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, status, pageNumber, revision]);

  function refresh() {
    setRevision(value => value + 1);
  }

  function openCreate() {
    setEditingId(null);
    setTitle("");
    setSlug("");
    setSlugEdited(false);
    setFormError("");
    setModal(true);
  }

  function openEdit(page) {
    setEditingId(page._id);
    setTitle(page.title);
    setSlug(page.slug);
    setSlugEdited(true);
    setFormError("");
    setModal(true);
  }

  async function savePage(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setFormError("");
    setNotice("");

    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
      };

      if (editingId) {
        await landingPages.update(editingId, payload);
        setNotice("Landing page updated successfully");
      } else {
        await landingPages.create(payload);
        setNotice("Landing page created successfully");

        setSearch("");
        setStatus("all");
        setPageNumber(1);
      }

      setModal(false);
      refresh();

    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function runAction(page, action) {
    if (busyId) return;

    if (
      action === "archive" &&
      !window.confirm(`Archive "${page.title}"?`)
    ) return;

    if (
      action === "unpublish" &&
      !window.confirm(`Unpublish "${page.title}"?`)
    ) return;

    setBusyId(page._id);
    setError("");
    setNotice("");

    try {
      await landingPages.action(page._id, action);

      const messages = {
        duplicate: "Landing page duplicated",
        publish: "Landing page published",
        archive: "Landing page archived",
        restore: "Landing page restored",
        unpublish: "Landing page unpublished",
      };

      setNotice(messages[action] || "Page updated");
      refresh();

    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="ms-pages">

      <div className="ms-pages-heading">
        <div>
          <h1>Landing Pages</h1>
          <p>Create and manage your campaigns.</p>
        </div>

        <button
          className="ms-primary-btn"
          onClick={openCreate}
        >
          <Plus size={18} />
          Create Page
        </button>
      </div>

      <div className="ms-page-stats">
        {[
          {
            label: "Total Pages",
            value: stats.total,
            icon: PanelsTopLeft,
          },
          {
            label: "Published",
            value: stats.published,
            icon: Globe,
          },
          {
            label: "Drafts",
            value: stats.draft,
            icon: FileText,
          },
          {
            label: "Archived",
            value: stats.archived,
            icon: Archive,
          },
        ].map(item => (
          <article className="ms-page-stat" key={item.label}>
            <div>
              <span>{item.label}</span>
              <item.icon size={20} />
            </div>
            <strong>
              {loading && !pages.length ? "—" : item.value}
            </strong>
          </article>
        ))}
      </div>

      <div className="ms-page-toolbar">
        <div className="ms-search">
          <Search size={18} />

          <input
            aria-label="Search landing pages"
            placeholder="Search landing pages..."
            value={search}
            onChange={event => {
              setSearch(event.target.value);
              setPageNumber(1);
            }}
          />
        </div>

        <select
          aria-label="Filter page status"
          value={status}
          onChange={event => {
            setStatus(event.target.value);
            setPageNumber(1);
          }}
        >
          <option value="all">All Status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {error && (
        <div className="ms-error" role="alert">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {notice && (
        <div className="ms-notice" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="ms-page-loading">
          <LoaderCircle className="ms-spinner" size={26} />
          Loading landing pages...
        </div>
      ) : error && !pages.length ? (
        <div className="ms-empty-card">
          <h2>Unable to load pages</h2>
          <button className="ms-primary-btn" onClick={refresh}>
            Try again
          </button>
        </div>
      ) : pages.length === 0 ? (
        <div className="ms-empty-card">
          <div className="ms-empty-icon">
            <PanelsTopLeft size={30} />
          </div>

          <h2>
            {search || status !== "all"
              ? "No matching landing pages"
              : "Create your first landing page"}
          </h2>

          <p>
            {search || status !== "all"
              ? "Try changing your search or filter."
              : "Start building your next campaign."}
          </p>

          <button
            className="ms-primary-btn"
            onClick={openCreate}
          >
            <Plus size={17} />
            New Landing Page
          </button>
        </div>
      ) : (
        <div className="ms-page-grid">

          {pages.map(page => {
            const image = page.product?.media?.find(
              item => item.type === "image"
            );

            const busy = busyId === page._id;

            return (
              <article className="ms-page-card" key={page._id}>

                <div className="ms-page-thumbnail">
                  {image ? (
                    <img
                      src={image.url}
                      alt={image.alt || page.title}
                      loading="lazy"
                    />
                  ) : (
                    <PanelsTopLeft size={38} strokeWidth={1.3} />
                  )}

                  <span className={`ms-status ${page.status}`}>
                    {page.status}
                  </span>
                </div>

                <div className="ms-page-card-body">
                  <h3>{page.title}</h3>

                  <p className="ms-page-slug">
                    /{page.slug}
                  </p>

                  <div className="ms-page-meta">
                    <span>
                      {new Date(page.updatedAt).toLocaleDateString()}
                    </span>

                    <span>
                      ৳{Number(
                        page.product?.salePrice || 0
                      ).toLocaleString("en-BD")}
                    </span>
                  </div>

                  <div className="ms-page-actions">
                    {page.status === "draft" && (
                      <button
                        disabled={Boolean(busyId)}
                        onClick={() => runAction(page, "publish")}
                      >
                        <Globe size={15} />
                        Publish
                      </button>
                    )}

                    {page.status === "published" && (
                      <button
                        onClick={() => window.open(
                          `/${page.slug}`,
                          "_blank",
                          "noopener,noreferrer"
                        )}
                      >
                        <Globe size={15} />
                        View Live
                      </button>
                    )}

                    {page.status !== "archived" && (
                      <button
                        disabled={busy}
                        onClick={() => navigate(
                          `/admin/pages/${page._id}/edit`
                        )}
                      >
                        <Pencil size={15} />
                        Open Editor
                      </button>
                    )}


                    {page.status !== "archived" && (
                      <button
                        disabled={busy}
                        onClick={() => openEdit(page)}
                      >
                        <Pencil size={15} />
                        Edit Info
                      </button>
                    )}

                    <button
                      disabled={busy}
                      onClick={() => runAction(page, "duplicate")}
                    >
                      <Copy size={15} />
                      Duplicate
                    </button>

                    {page.status === "archived" ? (
                      <button
                        disabled={busy}
                        onClick={() => runAction(page, "restore")}
                      >
                        <RotateCcw size={15} />
                        Restore
                      </button>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => runAction(page, "archive")}
                      >
                        <Archive size={15} />
                        Archive
                      </button>
                    )}

                    {page.status === "published" && (
                      <button
                        disabled={busy}
                        onClick={() => runAction(page, "unpublish")}
                      >
                        <Globe size={15} />
                        Unpublish
                      </button>
                    )}

                  </div>
                </div>

              </article>
            );
          })}

        </div>
      )}

      {totalPages > 1 && (
        <div className="ms-pagination">

          <button
            disabled={pageNumber <= 1 || loading}
            onClick={() => setPageNumber(value => value - 1)}
          >
            <ChevronLeft size={18} />
          </button>

          <span>Page {pageNumber} of {totalPages}</span>

          <button
            disabled={pageNumber >= totalPages || loading}
            onClick={() => setPageNumber(value => value + 1)}
          >
            <ChevronRight size={18} />
          </button>

        </div>
      )}

      {modal && (
        <div className="ms-modal-overlay">

          <section
            className="ms-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ms-modal-title"
          >

            <div className="ms-modal-header">
              <div>
                <h2 id="ms-modal-title">
                  {editingId
                    ? "Edit Landing Page"
                    : "Create Landing Page"}
                </h2>

                <p>
                  Set your page name and unique URL.
                </p>
              </div>

              <button
                className="ms-icon-btn"
                disabled={saving}
                aria-label="Close dialog"
                onClick={() => setModal(false)}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={savePage}>

              {formError && (
                <div className="ms-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="ms-field">
                <label htmlFor="page-title">
                  Landing Page Name
                </label>

                <input
                  className="ms-form-input"
                  id="page-title"
                  autoFocus
                  placeholder="e.g. Premium Honey"
                  value={title}
                  minLength={2}
                  maxLength={200}
                  required
                  onChange={event => {
                    const value = event.target.value;

                    setTitle(value);

                    if (!slugEdited) {
                      setSlug(generateSlug(value));
                    }
                  }}
                />
              </div>

              <div className="ms-field">
                <label htmlFor="page-slug">
                  Page URL Slug
                </label>

                <input
                  className="ms-form-input"
                  id="page-slug"
                  placeholder="premium-honey"
                  value={slug}
                  minLength={3}
                  maxLength={100}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                  onChange={event => {
                    setSlugEdited(true);
                    setSlug(event.target.value.toLowerCase());
                  }}
                />

                <small className="ms-field-hint">
                  Use English letters, numbers and hyphens.
                </small>

                <div className="ms-url-preview">
                  {window.location.origin}/{slug || "your-page"}
                </div>
              </div>

              <div className="ms-modal-footer">

                <button
                  type="button"
                  className="ms-secondary-btn"
                  disabled={saving}
                  onClick={() => setModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ms-primary-btn"
                  disabled={saving}
                >
                  {saving && (
                    <LoaderCircle
                      size={17}
                      className="ms-spinner"
                    />
                  )}

                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Create Landing Page"}
                </button>

              </div>

            </form>

          </section>

        </div>
      )}

    </section>
  );
}

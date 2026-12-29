import { useEffect, useState } from "react";

import {
  ShoppingBag,
  Clock3,
  PackageCheck,
  Wallet,
  Search,
  Download,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";

import { ordersApi } from "../../services/orders";

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

const payments = [
  "unpaid",
  "paid",
  "refunded",
];

const money = value =>
  "৳" + Number(value || 0).toLocaleString(
    "en-BD",
    { maximumFractionDigits: 2 }
  );

const date = value =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const message = error =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

function Status({ value }) {
  return (
    <span className={`mo-status mo-status-${value}`}>
      {value}
    </span>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  const [landingPages, setLandingPages] = useState([]);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [landingPage, setLandingPage] = useState("all");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [revision, setRevision] = useState(0);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selected, setSelected] = useState(null);
  const [nextStatus, setNextStatus] = useState("");
  const [nextPayment, setNextPayment] = useState("");

  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      if (!active) return;

      setLoading(true);
      setError("");

      try {
        const data = await ordersApi.list({
          search,
          status,
          paymentStatus,
          landingPage,
          page,
          limit: 20,
        });

        if (!active) return;

        setOrders(data.orders);
        setStats(data.stats);
        setLandingPages(data.landingPages);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);

        if (page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages);
        }

      } catch (err) {
        if (active) setError(message(err));
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    search,
    status,
    paymentStatus,
    landingPage,
    page,
    revision,
  ]);

  function refresh() {
    setRevision(value => value + 1);
  }

  function openDetails(order) {
    setSelected(order);
    setNextStatus(order.status);
    setNextPayment(order.paymentStatus);
    setNotice("");
    setError("");
  }

  async function saveOrder() {
    if (!selected || saving) return;

    setSaving(true);
    setError("");

    try {
      const updated = await ordersApi.update(
        selected._id,
        {
          status: nextStatus,
          paymentStatus: nextPayment,
        }
      );

      setSelected(updated);
      setNotice("Order updated successfully");
      refresh();

    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  async function exportCSV() {
    if (exporting) return;

    setExporting(true);
    setError("");

    try {
      await ordersApi.export({
        search,
        status,
        paymentStatus,
        landingPage,
      });

    } catch {
      setError("Unable to export orders. Check your filters.");
    } finally {
      setExporting(false);
    }
  }

  const cards = [
    ["Total Orders", stats.totalOrders || 0, ShoppingBag],
    ["Pending Orders", stats.pendingOrders || 0, Clock3],
    ["Delivered Orders", stats.deliveredOrders || 0, PackageCheck],
    ["Collected Revenue", money(stats.collectedRevenue), Wallet],
  ];

  return (
    <div className="mo-orders">

      <div className="mo-heading">

        <div>
          <h1>Orders</h1>
          <p>Manage orders across all landing pages.</p>
        </div>

        <div className="mo-actions">

          <button
            className="mo-btn"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="mo-btn mo-primary"
            onClick={exportCSV}
            disabled={exporting || loading}
          >
            <Download size={17} />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>

        </div>

      </div>

      <div className="mo-stats">

        {cards.map(([label, value, Icon]) => (
          <div className="mo-stat" key={label}>

            <div>
              <span>{label}</span>
              <strong>{loading ? "—" : value}</strong>
            </div>

            <div className="mo-stat-icon">
              <Icon size={22} />
            </div>

          </div>
        ))}

      </div>

      <div className="mo-filters">

        <div className="mo-search">
          <Search size={18} />

          <input
            placeholder="Search name, phone, order ID..."
            value={search}
            maxLength={100}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          aria-label="Order status"
          value={status}
          onChange={e => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Status</option>

          {statuses.map(value => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select
          aria-label="Payment status"
          value={paymentStatus}
          onChange={e => {
            setPaymentStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Payments</option>

          {payments.map(value => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select
          aria-label="Landing page"
          value={landingPage}
          onChange={e => {
            setLandingPage(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Landing Pages</option>

          {landingPages.map(item => (
            <option key={item._id} value={item._id}>
              {item.title}
            </option>
          ))}
        </select>

      </div>

      {error && (
        <div className="mo-error" role="alert">{error}</div>
      )}

      {notice && (
        <div className="mo-notice" role="status">{notice}</div>
      )}

      <div className="mo-table-card">

        {loading ? (
          <div className="mo-empty">
            <LoaderCircle className="ms-spinner" size={30} />
            <p>Loading orders...</p>
          </div>
        ) : error && !orders.length ? (
          <div className="mo-empty">
            <p>Unable to load orders.</p>
            <button className="mo-btn" onClick={refresh}>
              Retry
            </button>
          </div>
        ) : !orders.length ? (
          <div className="mo-empty">
            <ShoppingBag size={45} strokeWidth={1.3} />
            <h3>No orders found</h3>
            <p>New customer orders will appear here.</p>
          </div>
        ) : (
          <div className="mo-table-scroll">

            <table className="mo-table">

              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Product / Page</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {orders.map(order => (
                  <tr key={order._id}>

                    <td>
                      <strong>{order.orderNumber}</strong>
                      <small>{date(order.createdAt)}</small>
                    </td>

                    <td>
                      <strong>{order.customer.name}</strong>
                      <small>{order.customer.phone}</small>
                    </td>

                    <td>
                      <strong>{order.product.name}</strong>
                      <small>
                        {order.pageTitle} · Qty {order.product.quantity}
                      </small>
                    </td>

                    <td>
                      <strong>{money(order.total)}</strong>
                    </td>

                    <td><Status value={order.status} /></td>

                    <td><Status value={order.paymentStatus} /></td>

                    <td>
                      <button
                        className="mo-btn"
                        onClick={() => openDetails(order)}
                      >
                        <Eye size={15} />
                        Details
                      </button>
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

        <div className="mo-pagination">

          <span>{total} matching orders</span>

          <div>
            <button
              className="mo-btn"
              disabled={page <= 1 || loading}
              onClick={() => setPage(value => value - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={17} />
            </button>

            <span>{page} / {totalPages}</span>

            <button
              className="mo-btn"
              disabled={page >= totalPages || loading}
              onClick={() => setPage(value => value + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={17} />
            </button>
          </div>

        </div>

      </div>

      {selected && (

        <div
          className="mo-modal-overlay"
          onClick={() => !saving && setSelected(null)}
        >

          <section
            className="mo-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Order details"
            onClick={e => e.stopPropagation()}
          >

            <div className="mo-modal-header">

              <div>
                <h2>Order Details</h2>
                <small>{selected.orderNumber}</small>
              </div>

              <button
                className="mo-btn"
                disabled={saving}
                onClick={() => setSelected(null)}
                aria-label="Close details"
              >
                <X size={20} />
              </button>

            </div>

            <div className="mo-detail-section">

              <h3>Customer Information</h3>

              <strong>{selected.customer.name}</strong>

              <p>
                <a href={`tel:${selected.customer.phone}`}>
                  {selected.customer.phone}
                </a>
              </p>

              <p>{selected.customer.address || "No address"}</p>

              {selected.customer.note && (
                <p>Note: {selected.customer.note}</p>
              )}

            </div>

            <div className="mo-detail-section">

              <h3>Product Information</h3>

              <strong>{selected.product.name}</strong>

              <p>Landing Page: {selected.pageTitle}</p>
              <p>Quantity: {selected.product.quantity}</p>
              <p>Unit Price: {money(selected.product.unitPrice)}</p>

            </div>

            <div className="mo-detail-section mo-summary">

              <div>
                <span>Subtotal</span>
                <strong>{money(selected.subtotal)}</strong>
              </div>

              <div>
                <span>Delivery Charge</span>
                <strong>{money(selected.delivery.charge)}</strong>
              </div>

              <div className="mo-total">
                <span>Total Amount</span>
                <strong>{money(selected.total)}</strong>
              </div>

            </div>

            <div className="mo-detail-section">

              <h3>Campaign Attribution</h3>

              <p>
                Source: {selected.source?.utmSource || "Direct / Unknown"}
              </p>

              <p>
                Medium: {selected.source?.utmMedium || "—"}
              </p>

              <p>
                Campaign: {selected.source?.utmCampaign || "—"}
              </p>

            </div>

            <div className="mo-detail-section">

              <h3>Order Management</h3>

              <label>
                Order Status

                <select
                  value={nextStatus}
                  disabled={saving}
                  onChange={e => setNextStatus(e.target.value)}
                >
                  {statuses.map(value => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Payment Status

                <select
                  value={nextPayment}
                  disabled={saving}
                  onChange={e => setNextPayment(e.target.value)}
                >
                  {payments.map(value => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>

            </div>

            {error && <div className="mo-error">{error}</div>}

            {notice && <div className="mo-notice">{notice}</div>}

            <button
              className="mo-btn mo-primary mo-save"
              onClick={saveOrder}
              disabled={
                saving ||
                (
                  nextStatus === selected.status &&
                  nextPayment === selected.paymentStatus
                )
              }
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>

          </section>

        </div>
      )}

    </div>
  );
}

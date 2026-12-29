import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Layers3,
  PanelsTopLeft,
  Globe,
  ShoppingBag,
  Wallet,
  Banknote,
  Clock3,
  Image,
  ChartNoAxesCombined,
  ChevronRight,
  RefreshCw,
  ArrowUpRight,
  PackageOpen,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { overviewApi } from "../../services/overview";
import "../../styles/overview.css";

const number = value =>
  Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  });

const money = value => `৳${number(value)}`;

const actions = [
  {
    title: "Landing Pages",
    description: "Create and manage pages",
    icon: PanelsTopLeft,
    path: "/admin/pages",
  },
  {
    title: "Manage Orders",
    description: "Process customer orders",
    icon: ShoppingBag,
    path: "/admin/orders",
  },
  {
    title: "Media Library",
    description: "Manage images and videos",
    icon: Image,
    path: "/admin/media",
  },
  {
    title: "View Analytics",
    description: "Explore business performance",
    icon: ChartNoAxesCombined,
    path: "/admin/analytics",
  },
];

function Metric({ label, value, icon: Icon, note }) {
  return (
    <article className="mo-metric">
      <div className="mo-metric-top">
        <span>{label}</span>
        <div className="mo-icon">
          <Icon size={19} />
        </div>
      </div>

      <h2>{value}</h2>
      <small>{note}</small>
    </article>
  );
}

function HealthRow({ label, connected, known }) {
  return (
    <div className="mo-health-row">
      <span>{label}</span>

      <strong className={
        known
          ? connected ? "is-online" : "is-offline"
          : "is-unknown"
      }>
        {connected
          ? <CheckCircle2 size={15} />
          : <AlertCircle size={15} />}

        {!known
          ? "Unavailable"
          : connected ? "Connected" : "Disconnected"}
      </strong>
    </div>
  );
}

export default function Overview({ admin }) {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    overviewApi.get(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Unable to load workspace data."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    overviewApi.health(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setHealth(result);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHealth(null);
        }
      });

    return () => controller.abort();
  }, [refresh]);

  function reload() {
    setLoading(true);
    setError("");
    setData(null);
    setHealth(null);
    setRefresh(value => value + 1);
  }

  return (
    <section className="mo-overview">

      <header className="mo-welcome">
        <div>
          <span className="mo-eyebrow">
            YOUR WORKSPACE
          </span>

          <h1>Welcome back, {admin.name}.</h1>

          <p>
            Manage your landing pages, customer orders
            and business performance in one place.
          </p>

          <button
            className="mo-primary"
            onClick={() => navigate("/admin/pages")}
          >
            <PanelsTopLeft size={17} />
            Manage Landing Pages
            <ArrowUpRight size={16} />
          </button>
        </div>

        <Layers3
          className="mo-welcome-art"
          size={100}
          strokeWidth={1}
        />
      </header>

      <div className="mo-section-heading">
        <div>
          <h2>Business Overview</h2>
          <p>All-time workspace performance</p>
        </div>

        <button
          className="mo-refresh"
          onClick={reload}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {loading && (
        <div className="mo-empty" role="status">
          <LoaderCircle
            size={28}
            className="ms-spinner"
          />
          Loading workspace...
        </div>
      )}

      {error && !loading && (
        <div className="mo-error" role="alert">
          <AlertCircle size={20} />
          <span>{error}</span>
          <button onClick={reload}>Retry</button>
        </div>
      )}

      {data && !loading && !error && (
        <div className="mo-metrics">

          <Metric
            label="Landing Pages"
            value={number(data.pages.total)}
            icon={PanelsTopLeft}
            note={`${data.pages.draft} drafts`}
          />

          <Metric
            label="Published Pages"
            value={number(data.pages.published)}
            icon={Globe}
            note="Currently published"
          />

          <Metric
            label="Total Orders"
            value={number(data.orders.totalOrders)}
            icon={ShoppingBag}
            note="All submitted orders"
          />

          <Metric
            label="Gross Order Value"
            value={money(data.orders.grossOrderValue)}
            icon={Wallet}
            note="Includes cancelled and returned orders"
          />

          <Metric
            label="Paid Order Value"
            value={money(data.orders.paidOrderValue)}
            icon={Banknote}
            note="Orders currently marked paid"
          />

          <Metric
            label="Pending Orders"
            value={number(data.orders.pendingOrders)}
            icon={Clock3}
            note="Awaiting confirmation"
          />

        </div>
      )}

      <div className="mo-section-heading">
        <div>
          <h2>Quick Actions</h2>
          <p>Access your workspace modules</p>
        </div>
      </div>

      <div className="mo-actions">
        {actions.map(action => (
          <button
            className="mo-action"
            key={action.path}
            onClick={() => navigate(action.path)}
          >
            <div className="mo-icon">
              <action.icon size={21} />
            </div>

            <div>
              <strong>{action.title}</strong>
              <small>{action.description}</small>
            </div>

            <ChevronRight size={17} />
          </button>
        ))}
      </div>

      {data && !loading && !error && (
        <article className="mo-panel">
          <div className="mo-section-heading">
            <div>
              <h2>Recent Orders</h2>
              <p>Latest five customer orders</p>
            </div>

            <button
              className="mo-link"
              onClick={() => navigate("/admin/orders")}
            >
              View all
              <ChevronRight size={15} />
            </button>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="mo-empty">
              <PackageOpen size={38} strokeWidth={1.3} />
              <strong>No orders yet</strong>
              <span>
                New customer orders will appear here.
              </span>
            </div>
          ) : (
            <div className="mo-table-scroll">
              <table className="mo-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Product</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Payment</th>
                  </tr>
                </thead>

                <tbody>
                  {data.recentOrders.map(order => (
                    <tr key={order._id}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                        <small>
                          {new Date(order.createdAt)
                            .toLocaleDateString("en-BD", {
                              timeZone: "Asia/Dhaka",
                            })}
                        </small>
                      </td>

                      <td>
                        <strong>{order.product?.name}</strong>
                        <small>{order.pageTitle}</small>
                      </td>

                      <td>{money(order.total)}</td>

                      <td>
                        <span className={
                          `mo-status status-${order.status}`
                        }>
                          {order.status}
                        </span>
                      </td>

                      <td>
                        <span className={
                          `mo-status status-${order.paymentStatus}`
                        }>
                          {order.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}

      <div className="mo-bottom-grid">

        <article className="mo-panel">
          <div className="mo-section-heading">
            <div>
              <h2>System Health</h2>
              <p>Latest connection check</p>
            </div>
          </div>

          <HealthRow
            label="Backend API"
            known={Boolean(health)}
            connected={health?.status === "running"}
          />

          <HealthRow
            label="MongoDB Database"
            known={Boolean(health)}
            connected={health?.database === "connected"}
          />

          <div className="mo-health-row">
            <span>Environment</span>
            <strong>
              {health?.environment || "Unknown"}
            </strong>
          </div>
        </article>

        {data && (
          <article className="mo-panel">
            <div className="mo-section-heading">
              <div>
                <h2>Workspace Summary</h2>
                <p>Current workspace resources</p>
              </div>
            </div>

            <div className="mo-health-row">
              <span>Draft pages</span>
              <strong>{number(data.pages.draft)}</strong>
            </div>

            <div className="mo-health-row">
              <span>Archived pages</span>
              <strong>{number(data.pages.archived)}</strong>
            </div>

            <div className="mo-health-row">
              <span>Media files</span>
              <strong>{number(data.mediaCount)}</strong>
            </div>

            <div className="mo-health-row">
              <span>Delivered orders</span>
              <strong>
                {number(data.orders.deliveredOrders)}
              </strong>
            </div>
          </article>
        )}

      </div>

      {data && (
        <footer className="mo-footer">
          <span>
            Order value is not profit or bank settlement.
          </span>

          <span>
            Updated: {new Date(data.generatedAt)
              .toLocaleString("en-BD", {
                timeZone: "Asia/Dhaka",
              })}
          </span>
        </footer>
      )}

    </section>
  );
}

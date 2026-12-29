import { useEffect, useState } from "react";

import {
  Wallet,
  Banknote,
  ShoppingBag,
  ChartNoAxesCombined,
  PackageCheck,
  Activity,
  RefreshCw,
  CalendarDays,
  LoaderCircle,
  BarChart3,
  AlertCircle,
} from "lucide-react";

import { analyticsApi } from "../../services/analytics";

import "../../styles/analytics.css";

const number = value =>
  Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  });

const money = value => `৳${number(value)}`;

const percent = value =>
  value == null ? "—" : `${number(value)}%`;

function dateString(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getRange(days = 30) {
  const today = dateString(new Date());

  const start = new Date(
    new Date(`${today}T00:00:00+06:00`).getTime()
      - (days - 1) * 86400000
  );

  return {
    from: dateString(start),
    to: today,
  };
}

function MetricCard({
  label,
  value,
  icon: Icon,
  description,
}) {
  return (
    <article className="ma-metric">
      <div className="ma-metric-heading">
        <span>{label}</span>
        <div className="ma-metric-icon">
          <Icon size={19} />
        </div>
      </div>

      <h2>{value}</h2>
      <small>{description}</small>
    </article>
  );
}

function EmptyState({ text = "No data available" }) {
  return (
    <div className="ma-empty">
      <BarChart3 size={34} strokeWidth={1.4} />
      <strong>{text}</strong>
      <span>Data will appear here when available.</span>
    </div>
  );
}

function SalesChart({ daily = [] }) {
  const [active, setActive] = useState(null);

  const width = 900;
  const height = 280;

  const left = 85;
  const right = 20;
  const top = 20;
  const bottom = 40;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const maxValue = Math.max(
    1,
    ...daily.map(row =>
      Math.max(row.orderValue, row.collectedRevenue)
    )
  );

  const step = Math.pow(
    10,
    Math.floor(Math.log10(maxValue))
  );

  const maximum =
    Math.ceil(maxValue / step) * step;

  const x = index =>
    left + (
      daily.length === 1
        ? plotWidth / 2
        : index / Math.max(1, daily.length - 1)
          * plotWidth
    );

  const y = value =>
    top + plotHeight -
    (value / maximum) * plotHeight;

  const line = key =>
    daily.map((row, index) =>
      `${index === 0 ? "M" : "L"} ${x(index)} ${y(row[key])}`
    ).join(" ");

  const selected = daily[active];

  if (!daily.some(row => row.orders > 0)) {
    return (
      <EmptyState text="No orders in this period" />
    );
  }

  return (
    <div className="ma-chart">

      <div className="ma-chart-legend">
        <span>
          <i className="ma-orange-dot" />
          Gross order value
        </span>

        <span>
          <i className="ma-green-dot" />
          Paid order value
        </span>
      </div>

      {selected && (
        <div className="ma-chart-tooltip">
          <strong>{selected.date}</strong>
          <span>Gross: {money(selected.orderValue)}</span>
          <span>Paid: {money(selected.collectedRevenue)}</span>
          <span>Orders: {number(selected.orders)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Daily gross and paid order value chart"
        onMouseLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient
            id="ma-sales-fill"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#f36c21"
              stopOpacity=".16"
            />
            <stop
              offset="100%"
              stopColor="#f36c21"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>

        {Array.from({ length: 5 }, (_, index) => {
          const value = maximum * index / 4;

          return (
            <g key={index}>
              <line
                x1={left}
                x2={width - right}
                y1={y(value)}
                y2={y(value)}
                stroke="#e9edf2"
                strokeDasharray="4 5"
              />

              <text
                x={left - 12}
                y={y(value) + 4}
                textAnchor="end"
                className="ma-chart-label"
              >
                {number(value)}
              </text>
            </g>
          );
        })}

        <path
          d={`${line("orderValue")} L ${x(daily.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`}
          fill="url(#ma-sales-fill)"
        />

        <path
          d={line("orderValue")}
          fill="none"
          stroke="#f36c21"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <path
          d={line("collectedRevenue")}
          fill="none"
          stroke="#16a34a"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {daily.map((row, index) => {
          const showLabel =
            index % Math.max(
              1,
              Math.ceil(daily.length / 7)
            ) === 0;

          return (
            <g key={row.date}>
              {showLabel && (
                <text
                  x={x(index)}
                  y={height - 12}
                  textAnchor="middle"
                  className="ma-chart-label"
                >
                  {row.date.slice(5)}
                </text>
              )}

              <rect
                x={x(index) - plotWidth / daily.length / 2}
                y={top}
                width={plotWidth / daily.length}
                height={plotHeight}
                fill="transparent"
                onMouseEnter={() => setActive(index)}
                onClick={() => setActive(index)}
              />
            </g>
          );
        })}

        {selected && (
          <g pointerEvents="none">
            <line
              x1={x(active)}
              x2={x(active)}
              y1={top}
              y2={y(0)}
              stroke="#94a3b8"
              strokeDasharray="4 4"
            />

            <circle
              cx={x(active)}
              cy={y(selected.orderValue)}
              r="5"
              fill="#f36c21"
              stroke="white"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

const statusList = [
  ["pending", "Pending", "#f59e0b"],
  ["confirmed", "Confirmed", "#2563eb"],
  ["processing", "Processing", "#8b5cf6"],
  ["shipped", "Shipped", "#0891b2"],
  ["delivered", "Delivered", "#16a34a"],
  ["cancelled", "Cancelled", "#dc2626"],
  ["returned", "Returned", "#64748b"],
];

function StatusChart({ summary }) {
  const total = summary.totalOrders;

  if (!total) {
    return <EmptyState text="No order status data" />;
  }

  const segments = statusList.map(
    ([key, label, color], index) => {
      const value = summary[key] || 0;
      const share = value / total * 100;

      const offset = statusList
        .slice(0, index)
        .reduce(
          (sum, [previousKey]) =>
            sum + (summary[previousKey] || 0),
          0
        ) / total * 100;

      return {
        key,
        label,
        color,
        value,
        share,
        offset,
      };
    }
  );

  return (
    <div className="ma-status-chart">
      <svg viewBox="0 0 150 150">
        <circle
          cx="75"
          cy="75"
          r="58"
          fill="none"
          stroke="#edf0f4"
          strokeWidth="18"
        />

        {segments.filter(s => s.value > 0).map(s => (
          <circle
            key={s.key}
            cx="75"
            cy="75"
            r="58"
            fill="none"
            stroke={s.color}
            strokeWidth="18"
            pathLength="100"
            strokeDasharray={`${s.share} ${100 - s.share}`}
            strokeDashoffset={-s.offset}
            transform="rotate(-90 75 75)"
          />
        ))}

        <text
          x="75"
          y="73"
          textAnchor="middle"
          className="ma-donut-total"
        >
          {number(total)}
        </text>

        <text
          x="75"
          y="91"
          textAnchor="middle"
          className="ma-chart-label"
        >
          Total orders
        </text>
      </svg>

      <div className="ma-status-legend">
        {segments.map(s => (
          <div key={s.key}>
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <strong>{number(s.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function Sources({ sources, total }) {
  if (!sources.length) {
    return <EmptyState text="No order attribution data" />;
  }

  return (
    <div className="ma-source-list">
      {sources.map(source => {
        const share = total
          ? source.orders / total * 100
          : 0;

        return (
          <div
            className="ma-source-row"
            key={source._id}
          >
            <div>
              <strong>{source._id}</strong>
              <span>{number(source.orders)} orders</span>
            </div>

            <div className="ma-progress">
              <i style={{ width: `${share}%` }} />
            </div>

            <small>
              {money(source.orderValue)}
              {" · "}
              {percent(share)}
            </small>
          </div>
        );
      })}
    </div>
  );
}

function TopPages({ pages }) {
  if (!pages.length) {
    return <EmptyState text="No landing page sales" />;
  }

  return (
    <div className="ma-table-scroll">
      <table className="ma-table">
        <thead>
          <tr>
            <th>Landing page</th>
            <th>Orders</th>
            <th>Delivered</th>
            <th>Order value</th>
          </tr>
        </thead>

        <tbody>
          {pages.map((page, index) => (
            <tr key={page._id}>
              <td>
                <div className="ma-page-name">
                  <span>{index + 1}</span>
                  <div>
                    <strong>{page.title}</strong>
                    <small>/{page.slug}</small>
                  </div>
                </div>
              </td>

              <td>{number(page.orders)}</td>
              <td>{number(page.delivered)}</td>
              <td><b>{money(page.orderValue)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CapiHealth({ capi }) {
  const statuses = [
    ["sent", "Sent", "#16a34a"],
    ["pending", "Pending", "#f59e0b"],
    ["processing", "Processing", "#2563eb"],
    ["failed", "Failed", "#dc2626"],
    ["skipped", "Skipped", "#64748b"],
  ];

  return (
    <div>
      <div className="ma-capi-grid">
        {statuses.map(([key, label, color]) => (
          <div key={key}>
            <span>
              <i style={{ background: color }} />
              {label}
            </span>
            <strong>{number(capi[key])}</strong>
          </div>
        ))}
      </div>

      <div className="ma-capi-summary">
        <span>Total recorded events</span>
        <strong>{number(capi.total)}</strong>
      </div>

      <div className="ma-capi-summary">
        <span>Delivery success rate</span>
        <strong>{percent(capi.successRate)}</strong>
      </div>

      <p className="ma-note">
        Test events excluded. Success rate is sent /
        (sent + failed). Event history is retained
        for approximately 30 days.
      </p>
    </div>
  );
}

export default function Analytics() {
  const [range, setRange] = useState(() => getRange(30));
  const [preset, setPreset] = useState("30");
  const [landingPage, setLandingPage] = useState("all");

  const [data, setData] = useState(null);
  const [pages, setPages] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    analyticsApi.get({
      ...range,
      landingPage,
    }, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;

        setData(result);
        setPages(result.pages || []);
      })
      .catch(err => {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
          "Unable to load analytics."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [range, landingPage, refresh]);

  function prepareRequest() {
    setLoading(true);
    setError("");
    setData(null);
  }

  function changePreset(value) {
    setPreset(value);

    if (value !== "custom") {
      prepareRequest();
      setRange(getRange(Number(value)));
    }
  }

  function changeDate(key, value) {
    if (!value) return;

    prepareRequest();
    setPreset("custom");

    setRange(previous => ({
      ...previous,
      [key]: value,
    }));
  }

  function reload() {
    prepareRequest();
    setRefresh(value => value + 1);
  }

  const summary = data?.summary;

  return (
    <section className="ma-analytics">

      <header className="ma-heading">
        <div>
          <span className="ma-eyebrow">
            BUSINESS INTELLIGENCE
          </span>

          <h1>Performance Analytics</h1>

          <p>
            Track orders, landing page performance
            and conversion delivery.
          </p>
        </div>

        <button
          className="ma-refresh"
          onClick={reload}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </header>

      <div className="ma-filters">
        <div className="ma-filter-title">
          <CalendarDays size={19} />
          <strong>Report filters</strong>
        </div>

        <label>
          Date range
          <select
            value={preset}
            onChange={e => changePreset(e.target.value)}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 365 days</option>
            <option value="custom">Custom range</option>
          </select>
        </label>

        <label>
          From
          <input
            type="date"
            value={range.from}
            max={range.to}
            onChange={e =>
              changeDate("from", e.target.value)}
          />
        </label>

        <label>
          To
          <input
            type="date"
            value={range.to}
            min={range.from}
            onChange={e =>
              changeDate("to", e.target.value)}
          />
        </label>

        <label>
          Landing page
          <select
            value={landingPage}
            onChange={e => {
              prepareRequest();
              setLandingPage(e.target.value);
            }}
          >
            <option value="all">
              All landing pages
            </option>

            {pages.map(page => (
              <option key={page._id} value={page._id}>
                {page.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && (
        <div className="ma-loading" role="status">
          <LoaderCircle
            size={30}
            className="ms-spinner"
          />
          Loading analytics...
        </div>
      )}

      {error && !loading && (
        <div className="ma-error" role="alert">
          <AlertCircle size={22} />
          <span>{error}</span>
          <button onClick={reload}>Try again</button>
        </div>
      )}

      {!loading && !error && summary && (
        <>
          <div className="ma-report-period">
            <span>
              {data.range.from} — {data.range.to}
            </span>
            <span>BDT · Asia/Dhaka</span>
          </div>

          <div className="ma-metrics">

            <MetricCard
              label="Gross Order Value"
              value={money(summary.grossOrderValue)}
              icon={Wallet}
              description="All submitted orders"
            />

            <MetricCard
              label="Paid Order Value"
              value={money(summary.collectedRevenue)}
              icon={Banknote}
              description="Orders currently marked paid"
            />

            <MetricCard
              label="Total Orders"
              value={number(summary.totalOrders)}
              icon={ShoppingBag}
              description="Orders created in this period"
            />

            <MetricCard
              label="Average Order Value"
              value={money(summary.averageOrderValue)}
              icon={ChartNoAxesCombined}
              description="Gross order value per order"
            />

            <MetricCard
              label="Delivered Orders"
              value={number(summary.delivered)}
              icon={PackageCheck}
              description={`Delivery success: ${percent(summary.deliverySuccessRate)}`}
            />

            <MetricCard
              label="CAPI Success Rate"
              value={percent(data.capi.successRate)}
              icon={Activity}
              description="Completed live delivery attempts"
            />
          </div>

          <article className="ma-panel">
            <div className="ma-panel-heading">
              <h2>Order Value Trend</h2>
              <p>Daily performance by order creation date</p>
            </div>

            <SalesChart daily={data.daily} />
          </article>

          <div className="ma-two-column">
            <article className="ma-panel">
              <div className="ma-panel-heading">
                <h2>Order Status</h2>
                <p>Current status of selected orders</p>
              </div>

              <StatusChart summary={summary} />
            </article>

            <article className="ma-panel">
              <div className="ma-panel-heading">
                <h2>Order Sources</h2>
                <p>Top 10 UTM sources by order count</p>
              </div>

              <Sources
                sources={data.sources}
                total={summary.totalOrders}
              />
            </article>
          </div>

          <article className="ma-panel">
            <div className="ma-panel-heading">
              <h2>Top Landing Pages</h2>
              <p>Ranked by gross order value</p>
            </div>

            <TopPages pages={data.topPages} />
          </article>

          <article className="ma-panel">
            <div className="ma-panel-heading">
              <h2>Conversions API Health</h2>
              <p>Server-side event delivery monitoring</p>
            </div>

            <CapiHealth capi={data.capi} />
          </article>

          <footer className="ma-footer">
            <span>
              Order value is not profit or bank settlement.
            </span>

            <span>
              Updated: {new Date(
                data.generatedAt
              ).toLocaleString("en-BD", {
                timeZone: "Asia/Dhaka",
              })}
            </span>
          </footer>
        </>
      )}
    </section>
  );
}

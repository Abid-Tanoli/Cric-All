import React from "react";
import { Link } from "react-router-dom";

const formatDate = (value) => value ? new Date(value).toLocaleDateString() : "TBC";

export default function SeriesCard({ series }) {
  return (
    <Link
      to={`/international/series/${series.id}`}
      className="group block overflow-hidden rounded-xl bg-card hover:bg-accent ring-1 ring-border transition"
    >
      <div className="border-b border-border p-5">
        <p className="text-sm font-bold text-link">
          {series.category ? `${series.category} series` : "Live Series"}
        </p>
        <h3 className="mt-3 line-clamp-2 min-h-[3.5rem] text-xl font-bold capitalize leading-tight text-foreground group-hover:text-link">
          {series.name}
        </h3>
        <p className="mt-3 text-sm font-bold text-muted-foreground">
          {formatDate(series.startDate)} - {formatDate(series.endDate)}
        </p>
      </div>
      <div className="grid grid-cols-4 divide-x divide-border text-center">
        <Metric label="ODI" value={series.odi} />
        <Metric label="T20" value={series.t20} />
        <Metric label="Test" value={series.test} />
        <Metric label="Matches" value={series.matches || "-"} />
      </div>
    </Link>
  );
}

function Metric({ label, value }) {
  return (
    <div className="p-3">
      <p className="text-lg font-bold text-link">{value}</p>
      <p className="text-sm font-bold capitalize text-muted-foreground">{label}</p>
    </div>
  );
}

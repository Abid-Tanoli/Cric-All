export default function MetricSmall({ label, value }) {
  return (
    <div>
      <div className="text-sm sm:text-sm font-black capitalize text-cric-muted">{label}</div>
      <div className="text-sm sm:text-base font-black tabular-nums text-cric-text">{value}</div>
    </div>
  );
}

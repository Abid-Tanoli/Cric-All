export default function MetricSmall({ label, value }) {
  return (
    <div>
      <div className="text-sm sm:text-sm font-bold capitalize text-muted-foreground">{label}</div>
      <div className="text-sm sm:text-base font-bold tabular-nums text-foreground">{value}</div>
    </div>
  );
}

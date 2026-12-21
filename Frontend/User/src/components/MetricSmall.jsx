export default function MetricSmall({ label, value }) {
  return (
    <div>
      <div className="text-sm sm:text-sm font-black capitalize text-muted-foreground">{label}</div>
      <div className="text-sm sm:text-base font-black tabular-nums text-foreground">{value}</div>
    </div>
  );
}

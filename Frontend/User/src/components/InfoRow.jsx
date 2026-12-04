export default function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between gap-2 text-sm sm:text-sm">
      <dt className="font-bold text-cric-muted uppercase tracking-widest text-sm sm:text-sm shrink-0">{label}</dt>
      <dd className="font-semibold text-cric-text text-right min-w-0 break-words">{value}</dd>
    </div>
  );
}

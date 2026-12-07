// list: children are InfoRow label/value pairs (a <dl>). Pass list={false} for free content.
export default function InfoCard({ title, children, list = true }) {
  const Body = list ? "dl" : "div";
  return (
    <div className="rounded-xl bg-cric-card p-3 sm:p-4 shadow-sm ring-1 ring-cric-border">
      <h2 className="mb-2 sm:mb-3 text-sm sm:text-sm font-black capitalize text-cric-muted">{title}</h2>
      <Body className="space-y-1.5 sm:space-y-2">{children}</Body>
    </div>
  );
}

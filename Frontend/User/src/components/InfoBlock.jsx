export default function InfoBlock({ title, children }) {
  return (
    <div className="rounded-xl bg-card p-3 sm:p-4 ring-1 ring-border">
      <h3 className="text-sm sm:text-sm font-bold capitalize text-muted-foreground">{title}</h3>
      <p className="mt-1.5 sm:mt-2 text-sm sm:text-sm leading-5 sm:leading-6 text-foreground">{children}</p>
    </div>
  );
}

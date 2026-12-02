export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight ${className}`}>
      <img src="/favicon.svg" alt="" className="size-8" />
      Roomora
    </span>
  );
}

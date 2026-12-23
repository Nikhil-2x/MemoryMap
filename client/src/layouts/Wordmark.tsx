export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 text-xl font-bold tracking-tight ${className}`}>
      <img src="/favicon.svg" alt="" className="size-7" />
      MemoryMap
    </span>
  );
}

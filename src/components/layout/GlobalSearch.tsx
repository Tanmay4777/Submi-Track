import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { globalSearch } from "@/lib/workspace.functions";
import { Input } from "@/components/ui/input";

export function GlobalSearch() {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const search = useServerFn(globalSearch);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isFetching } = useQuery({
    queryKey: ["search", term],
    queryFn: () => search({ data: { q: term } }),
    enabled: term.length >= 2,
  });

  const total = data ? data.assignments.length + data.doubts.length + data.people.length : 0;
  const close = () => setOpen(false);

  return (
    <div className="relative hidden max-w-sm flex-1 md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(close, 150)}
        onKeyDown={(e) => e.key === "Escape" && close()}
        placeholder="Search assignments, doubts, people…"
        className="pl-9"
        aria-label="Search"
      />
      {open && term.length >= 2 ? (
        <div className="absolute left-0 right-0 top-11 z-40 max-h-96 overflow-auto rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-panel">
          {isFetching && !data ? (
            <p className="p-2 text-sm text-muted-foreground">Searching…</p>
          ) : total === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">No results for “{term}”.</p>
          ) : (
            <>
              <Group label="Assignments">
                {data!.assignments.map((a) => (
                  <Link key={a.id} to="/app/assignments" onClick={close} className="block rounded px-2 py-1.5 text-sm hover:bg-muted">
                    {a.title} <span className="text-xs text-muted-foreground">· {a.subject || "General"}</span>
                  </Link>
                ))}
              </Group>
              <Group label="Doubts">
                {data!.doubts.map((d) => (
                  <Link key={d.id} to="/app/doubts" onClick={close} className="block rounded px-2 py-1.5 text-sm hover:bg-muted">
                    {d.title}
                  </Link>
                ))}
              </Group>
              <Group label="People">
                {data!.people.map((p) => (
                  <Link key={p.id} to="/app/people" onClick={close} className="block rounded px-2 py-1.5 text-sm hover:bg-muted">
                    {p.name} <span className="text-xs text-muted-foreground">· {p.email}</span>
                  </Link>
                ))}
              </Group>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode[] }) {
  if (children.length === 0) return null;
  return (
    <div className="mb-1">
      <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

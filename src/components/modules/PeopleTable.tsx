import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listInstitutionMembers } from "@/lib/profile.functions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState, EmptyState } from "@/components/common/states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function PeopleTable() {
  const fetchMembers = useServerFn(listInstitutionMembers);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["institution-members"],
    queryFn: () => fetchMembers(),
  });

  if (isLoading) return <LoadingState label="Loading directory…" />;
  if (error)
    return (
      <ErrorState
        title="Couldn't load the directory"
        description={error instanceof Error ? error.message : "Unexpected error."}
        onRetry={() => void refetch()}
      />
    );
  if (!data || data.length === 0)
    return <EmptyState title="No members yet" description="Invited people will appear here." />;

  return (
    <Card className="overflow-hidden p-0 shadow-soft">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Email</TableHead>
            <TableHead className="text-right">Institution</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((person) => (
            <TableRow key={person.id}>
              <TableCell className="font-medium">{person.full_name ?? "—"}</TableCell>
              <TableCell className="hidden sm:table-cell text-muted-foreground">
                {person.email ?? "—"}
              </TableCell>
              <TableCell className="text-right">
                <Badge variant="secondary">{person.institution || "Unassigned"}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

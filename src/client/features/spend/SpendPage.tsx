import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowClockwiseIcon, WarningIcon } from "@phosphor-icons/react";
import { Panel, PanelHead, Seg } from "@/client/components/optic";
import { getDataforseoSpendReport } from "@/serverFunctions/spend";
import { creditFeatureLabel } from "@/shared/billing-credit-features";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/client/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";

const WINDOWS = [7, 30, 90] as const;

const usd = (value: number) =>
  value.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: value > 0 && value < 0.01 ? 4 : 2,
  });

const UNASSIGNED = "unassigned";
const ALL = "all";

export function SpendPage() {
  const [days, setDays] = useState<number>(30);
  const [projectId, setProjectId] = useState<string>(ALL);

  const reportQuery = useQuery({
    queryKey: ["dataforseo-spend", days, projectId],
    queryFn: () =>
      getDataforseoSpendReport({
        data: { days, projectId: projectId === ALL ? undefined : projectId },
      }),
    staleTime: 30_000,
  });

  const report = reportQuery.data;
  const summary = report?.summary;
  // Backfilled history predates project attribution, so it groups as unassigned.
  const projectName = (id: string) =>
    id === UNASSIGNED
      ? "No project"
      : (report?.projects.find((p) => p.id === id)?.name ?? id);
  const projectItems = [
    { value: ALL, label: "All projects" },
    ...(report?.projects ?? []).map((p) => ({ value: p.id, label: p.name })),
    { value: UNASSIGNED, label: "No project" },
  ];
  const maxDay = Math.max(1, ...(summary?.byDay ?? []).map((d) => d.costUsd));

  return (
    <div className="mx-auto w-full max-w-5xl p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Data spend</h1>
          <p className="text-sm text-muted-foreground">
            What this deployment spent on your own DataForSEO account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            items={projectItems}
            value={projectId}
            onValueChange={(value) => {
              if (value != null) setProjectId(value);
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-44"
              aria-label="Filter by project"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {projectItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Seg
            size="sm"
            label="Window"
            value={days}
            onChange={setDays}
            options={WINDOWS.map((window) => ({
              value: window,
              label: `${window}d`,
            }))}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => void reportQuery.refetch()}
            aria-label="Refresh"
          >
            <ArrowClockwiseIcon
              className={`size-4 ${reportQuery.isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Panel className="flex flex-col gap-1 p-5">
          <p className="text-sm text-muted-foreground">Balance left</p>
          <p className="text-2xl font-semibold">
            {report?.account?.balanceUsd != null
              ? usd(report.account.balanceUsd)
              : "—"}
          </p>
          <p className="text-sm text-muted-foreground">
            Live from DataForSEO (free to read)
          </p>
        </Panel>
        <Panel className="flex flex-col gap-1 p-5">
          <p className="text-sm text-muted-foreground">Spent in window</p>
          <p className="text-2xl font-semibold">
            {summary ? usd(summary.totalUsd) : "—"}
          </p>
          <p className="text-sm text-muted-foreground">
            Recorded here, last {days} days
          </p>
        </Panel>
        <Panel className="flex flex-col gap-1 p-5">
          <p className="text-sm text-muted-foreground">Billed but failed</p>
          <p
            className={`text-2xl font-semibold ${summary && summary.wastedUsd > 0 ? "text-warning" : ""}`}
          >
            {summary ? usd(summary.wastedUsd) : "—"}
          </p>
          <p className="text-sm text-muted-foreground">
            Charged calls that returned nothing
          </p>
        </Panel>
      </div>

      {report?.account == null && !reportQuery.isPending ? (
        <Alert variant="warning" className="mb-6">
          <WarningIcon />
          <AlertDescription>
            Could not read the DataForSEO account balance. History below is
            still accurate.
          </AlertDescription>
        </Alert>
      ) : null}

      {reportQuery.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : summary && summary.byFeature.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No spend recorded yet.</EmptyTitle>
            <EmptyDescription>
              Spend is recorded from the moment this feature shipped — calls
              made before then are not shown. Run any research tool and it will
              appear here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : summary ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel>
            <PanelHead title="By feature" />
            <div className="px-5 pb-5">
              <Table>
                <TableBody>
                  {summary.byFeature.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{creditFeatureLabel(row.key)}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {row.calls} calls
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {usd(row.costUsd)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>

          <Panel>
            <PanelHead title="By project" />
            <div className="px-5 pb-5">
              <Table>
                <TableBody>
                  {summary.byProject.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>{projectName(row.key)}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {row.calls} calls
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {usd(row.costUsd)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>

          <Panel>
            <PanelHead title="By day" />
            <div className="px-5 pb-5">
              <ul className="space-y-2">
                {summary.byDay.map((row) => (
                  <li key={row.key} className="flex items-center gap-3 text-sm">
                    <span className="w-24 shrink-0 text-muted-foreground">
                      {row.key}
                    </span>
                    <span className="h-2 flex-1 rounded-full bg-muted">
                      <span
                        className="block h-2 rounded-full bg-primary"
                        style={{ width: `${(row.costUsd / maxDay) * 100}%` }}
                      />
                    </span>
                    <span className="w-20 shrink-0 text-right font-medium">
                      {usd(row.costUsd)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>

          <Panel className="lg:col-span-2">
            <PanelHead title="Recent calls" />
            <div className="px-5 pb-5">
              <div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>When</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>For</TableHead>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.recent.map((row, index) => (
                      <TableRow key={`${row.occurredAt}-${index}`}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {row.occurredAt.slice(0, 16).replace("T", " ")}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {row.projectId ? projectName(row.projectId) : "—"}
                        </TableCell>
                        <TableCell className="max-w-[16rem] truncate font-medium">
                          {row.subject ?? "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.path}
                          {row.outcome === "charged_failure" ? (
                            <Badge variant="warning" size="sm" className="ml-2">
                              failed
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.source ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {usd(row.costUsd)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

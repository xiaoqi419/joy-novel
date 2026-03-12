import { useEffect, useState } from "react";
import { Button, Card, CardBody, CardHeader, Chip } from "@heroui/react";

type SnapshotInfo = {
  commit: string;
  stage: string;
  message: string;
  timestamp: string;
};

type SnapshotPanelProps = {
  workflowId: string | null;
  onRestore: (commit: string, stage: string) => Promise<void>;
  refreshKey?: number;
};

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) {
    throw new Error(`请求失败: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export default function SnapshotPanel({
  workflowId,
  refreshKey,
}: SnapshotPanelProps) {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    if (!workflowId) {
      setSnapshots([]);
      return;
    }

    let cancelled = false;
    const loadSnapshots = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchJson<SnapshotInfo[]>(
          `/workflows/${workflowId}/snapshots`,
        );
        if (!cancelled) {
          setSnapshots(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "加载失败");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadSnapshots();

    return () => {
      cancelled = true;
    };
  }, [workflowId, refreshKey]);

  if (!workflowId) {
    return (
      <Card shadow="sm">
        <CardBody className="text-sm text-default-500">
          暂无流程可用快照。
        </CardBody>
      </Card>
    );
  }

  return (
    <Card shadow="sm">
      <CardHeader className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">快照历史</h3>
          <p className="text-xs text-default-500">Git 快照回退</p>
        </div>
        <Chip size="sm" variant="flat">
          {snapshots.length} 条
        </Chip>
      </CardHeader>
      <CardBody className="space-y-3">
        {loading ? <p className="text-sm text-default-500">加载中…</p> : null}
        {error ? <p className="text-sm text-danger-600">{error}</p> : null}
        {!loading && snapshots.length === 0 && !error ? (
          <p className="text-sm text-default-500">暂无快照记录。</p>
        ) : null}
        <div className="space-y-2">
          {snapshots.map((snapshot) => (
            <div
              key={snapshot.commit}
              className="flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <p className="font-medium">{snapshot.stage}</p>
                <p className="text-xs text-default-500">
                  {formatTime(snapshot.timestamp)}
                </p>
                <p className="text-xs text-default-400">{snapshot.message}</p>
              </div>
              <Button
                size="sm"
                radius="sm"
                variant="flat"
                onPress={async () => {
                  setRestoring(snapshot.commit);
                  try {
                    await onRestore(snapshot.commit, snapshot.stage);
                  } finally {
                    setRestoring(null);
                  }
                }}
                isLoading={restoring === snapshot.commit}
              >
                回退到此版本
              </Button>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

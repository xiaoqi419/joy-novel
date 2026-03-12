import { useEffect, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Select,
  SelectItem,
  Textarea,
} from "@heroui/react";

type ReviewRound = {
  id: string;
  round_index: number;
  round_type: string;
  status?: string;
};

type Review = {
  id: string;
  reviewer_role: string;
  comments: string;
  suggested_text: string;
  status: string;
};

type ReviewUpdate = {
  status?: string;
  comments?: string;
  suggested_text?: string;
};

type ReviewPanelProps = {
  rounds: ReviewRound[];
  itemsByRound: Map<string, Review[]>;
  onSave: (reviewId: string, payload: ReviewUpdate) => Promise<void>;
};

type Draft = {
  comments: string;
  suggested_text: string;
  status: string;
};

const roleLabels: Record<string, string> = {
  structure: "结构节奏",
  character: "人物对白",
  narration: "叙述视角",
  mutual: "互评",
};

const statusLabels: Record<string, string> = {
  pending: "待处理",
  completed: "完成",
  failed: "失败",
};

const statusOptions = [
  { value: "pending", label: "待处理" },
  { value: "completed", label: "完成" },
  { value: "failed", label: "失败" },
];

function getStatusColor(status: string) {
  if (status === "completed") {
    return "success" as const;
  }
  if (status === "failed") {
    return "danger" as const;
  }
  if (status === "running") {
    return "warning" as const;
  }
  return "default" as const;
}

export default function ReviewPanel({
  rounds,
  itemsByRound,
  onSave,
}: ReviewPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, Draft> = {};
    rounds.forEach((round) => {
      const items = itemsByRound.get(round.id) ?? [];
      items.forEach((review) => {
        next[review.id] = {
          comments: review.comments ?? "",
          suggested_text: review.suggested_text ?? "",
          status: review.status ?? "pending",
        };
      });
    });
    setDrafts(next);
  }, [rounds, itemsByRound]);

  const updateDraft = (review: Review, patch: Partial<Draft>) => {
    setDrafts((prev) => {
      const current = prev[review.id] ?? {
        comments: review.comments ?? "",
        suggested_text: review.suggested_text ?? "",
        status: review.status ?? "pending",
      };
      return {
        ...prev,
        [review.id]: { ...current, ...patch },
      };
    });
  };

  const handleSave = async (review: Review, statusOverride?: string) => {
    const draft = drafts[review.id] ?? {
      comments: review.comments ?? "",
      suggested_text: review.suggested_text ?? "",
      status: review.status ?? "pending",
    };
    const payload: ReviewUpdate = {
      comments: draft.comments,
      suggested_text: draft.suggested_text,
      status: statusOverride ?? draft.status,
    };

    if (statusOverride) {
      updateDraft(review, { status: statusOverride });
    }

    setSavingId(review.id);
    try {
      await onSave(review.id, payload);
    } finally {
      setSavingId(null);
    }
  };

  if (rounds.length === 0) {
    return (
      <Card shadow="sm">
        <CardBody className="text-sm text-default-500">暂无评审记录。</CardBody>
      </Card>
    );
  }

  return (
    <Card shadow="sm">
      <CardHeader>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">评审编辑</h3>
          <p className="text-xs text-default-500">填写评语、建议稿与状态</p>
        </div>
      </CardHeader>
      <CardBody className="space-y-6">
        {rounds.map((round) => {
          const items = itemsByRound.get(round.id) ?? [];
          const roundTitle =
            round.round_type === "mutual"
              ? `互评回合 ${round.round_index}`
              : `主评回合 ${round.round_index}`;
          return (
            <div key={round.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold">{roundTitle}</h4>
                  {round.status ? (
                    <p className="text-xs text-default-500">
                      状态：{statusLabels[round.status] ?? round.status}
                    </p>
                  ) : null}
                </div>
                <Chip size="sm" variant="flat">
                  {round.round_type}
                </Chip>
              </div>

              {items.length === 0 ? (
                <p className="text-sm text-default-500">暂无评审条目。</p>
              ) : null}

              <div className="space-y-4">
                {items.map((review) => {
                  const draft = drafts[review.id] ?? {
                    comments: review.comments ?? "",
                    suggested_text: review.suggested_text ?? "",
                    status: review.status ?? "pending",
                  };
                  const roleLabel =
                    roleLabels[review.reviewer_role] ?? review.reviewer_role;
                  const statusLabel =
                    statusLabels[draft.status] ?? draft.status ?? "pending";
                  return (
                    <div
                      key={review.id}
                      className="space-y-3 rounded-lg border p-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold">{roleLabel}</p>
                          <p className="text-xs text-default-500">
                            {review.reviewer_role}
                          </p>
                        </div>
                        <Chip
                          size="sm"
                          variant="flat"
                          color={getStatusColor(draft.status)}
                        >
                          {statusLabel}
                        </Chip>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-1">
                          <p className="text-xs text-default-500">评语</p>
                          <Textarea
                            value={draft.comments}
                            minRows={4}
                            onValueChange={(value) =>
                              updateDraft(review, { comments: value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-default-500">建议稿</p>
                          <Textarea
                            value={draft.suggested_text}
                            minRows={4}
                            onValueChange={(value) =>
                              updateDraft(review, { suggested_text: value })
                            }
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          aria-label="评审状态"
                          size="sm"
                          selectedKeys={new Set([draft.status])}
                          onSelectionChange={(keys) => {
                            const value = Array.from(keys).join("");
                            if (value) {
                              updateDraft(review, { status: value });
                            }
                          }}
                          className="max-w-[160px]"
                        >
                          {statusOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </Select>
                        <Button
                          size="sm"
                          radius="sm"
                          color="primary"
                          onPress={() => handleSave(review)}
                          isLoading={savingId === review.id}
                        >
                          保存
                        </Button>
                        <Button
                          size="sm"
                          radius="sm"
                          variant="flat"
                          onPress={() => handleSave(review, "completed")}
                          isDisabled={draft.status === "completed"}
                        >
                          标记完成
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

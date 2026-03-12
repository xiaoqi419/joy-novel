import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Input,
  Select,
  SelectItem,
  Tabs,
  Tab,
  Textarea,
} from "@heroui/react";
import DiffPane from "./DiffPane";
import ReviewPanel from "./ReviewPanel";
import SnapshotPanel from "./SnapshotPanel";

const tabItems = [
  { key: "discussion", title: "讨论过程" },
  { key: "final", title: "最终输出" },
];

const workflowStatusLabels: Record<string, string> = {
  pending: "待执行",
  running: "执行中",
  review: "待评审",
  reviewed: "已复查",
  completed: "已完成",
  failed: "失败",
};

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

type Project = {
  id: string;
  name: string;
  description?: string | null;
  config?: Record<string, unknown>;
};

type Chapter = {
  id: string;
  title: string;
  order: number;
  source_text: string;
  latest_text: string;
};

type WorkflowRun = {
  id: string;
  status: string;
};

type WorkflowStage = {
  stage: string;
  input_text: string;
  output_text: string;
};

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

type Decision = {
  scorecard: string;
  status: string;
  route: string;
};

type NoticeTone = "info" | "error";

type ReviewUpdate = {
  status?: string;
  comments?: string;
  suggested_text?: string;
};

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) {
    throw new Error(`请求失败: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new Error(`请求失败: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

async function patchJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new Error(`请求失败: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

async function fetchOptionalJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_BASE}${path}`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`请求失败: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

function formatReviews(
  rounds: ReviewRound[],
  itemsByRound: Map<string, Review[]>,
  decision: Decision | null,
): string {
  const sections: string[] = [];

  if (rounds.length === 0) {
    sections.push("暂无评审记录。");
  } else {
    rounds.forEach((round) => {
      const title =
        round.round_type === "mutual"
          ? `互评回合 ${round.round_index}`
          : `主评回合 ${round.round_index}`;
      const items = itemsByRound.get(round.id) ?? [];
      if (items.length === 0) {
        sections.push(`【${title}】\n暂无评审内容。`);
        return;
      }
      const body = items
        .map((review) => {
          const lines = [`【${review.reviewer_role}】${review.comments || "暂无评语"}`];
          if (review.suggested_text?.trim()) {
            lines.push("建议稿：");
            lines.push(review.suggested_text.trim());
          }
          if (review.status) {
            lines.push(`状态：${review.status}`);
          }
          return lines.join("\n");
        })
        .join("\n\n");
      sections.push(`【${title}】\n${body}`);
    });
  }

  if (decision?.scorecard?.trim()) {
    sections.push(`【Codex 评分/结论】\n${decision.scorecard.trim()}`);
  }

  return sections.join("\n\n");
}

export default function DocumentWorkspace() {
  const [activeTab, setActiveTab] = useState("discussion");
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">(
    "loading",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<NoticeTone>("info");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [originalText, setOriginalText] = useState("");
  const [polishedText, setPolishedText] = useState("");
  const [discussionText, setDiscussionText] = useState("");
  const [finalText, setFinalText] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDescription, setNewProjectDescription] = useState("");
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [newChapterOrder, setNewChapterOrder] = useState("");
  const [newChapterText, setNewChapterText] = useState("");
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [reviewRounds, setReviewRounds] = useState<ReviewRound[]>([]);
  const [reviewItemsByRound, setReviewItemsByRound] = useState(
    new Map<string, Review[]>(),
  );
  const [decisionInfo, setDecisionInfo] = useState<Decision | null>(null);
  const [finalDraft, setFinalDraft] = useState("");
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [mutualReviewEnabled, setMutualReviewEnabled] = useState(true);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [isSavingChapter, setIsSavingChapter] = useState(false);
  const [isLoadingChapters, setIsLoadingChapters] = useState(false);
  const [isAutoReviewing, setIsAutoReviewing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadWorkspace = async () => {
      setStatus("loading");
      setErrorMessage(null);
      setNotice(null);
      setNoticeTone("info");

      try {
        const projectList = await fetchJson<Project[]>("/projects");
        if (cancelled) {
          return;
        }
        setProjects(projectList);

        if (projectList.length === 0) {
          setSelectedProjectId(null);
          setSelectedChapterId(null);
          setProjectId(null);
          setChapterId(null);
          setChapters([]);
          setWorkflowId(null);
          setWorkflowStatus(null);
          setReviewRounds([]);
          setReviewItemsByRound(new Map());
          setDecisionInfo(null);
          setOriginalText("");
          setPolishedText("");
          setFinalText("");
          setFinalDraft("");
          setDiscussionText("暂无评审记录。");
          setNotice("暂无项目，请先创建。");
          setStatus("ready");
          return;
        }

        const resolvedProjectId = selectedProjectId ?? projectList[0].id;
        if (selectedProjectId !== resolvedProjectId) {
          setSelectedProjectId(resolvedProjectId);
        }
        const project =
          projectList.find((item) => item.id === resolvedProjectId) ?? projectList[0];

        const projectChanged = project.id !== projectId;
        if (projectChanged) {
          const mutualDefault =
            typeof project.config?.mutual_review === "boolean"
              ? (project.config.mutual_review as boolean)
              : true;
          setMutualReviewEnabled(mutualDefault);
        }

        setProjectId(project.id);

        setIsLoadingChapters(true);
        const chapterList = await fetchJson<Chapter[]>(
          `/projects/${project.id}/chapters`,
        );
        if (cancelled) {
          return;
        }
        setChapters(chapterList);
        setIsLoadingChapters(false);

        if (chapterList.length === 0) {
          setSelectedChapterId(null);
          setChapterId(null);
          setWorkflowId(null);
          setWorkflowStatus(null);
          setReviewRounds([]);
          setReviewItemsByRound(new Map());
          setDecisionInfo(null);
          setOriginalText("");
          setPolishedText("");
          setFinalText("");
          setFinalDraft("");
          setDiscussionText("暂无评审记录。");
          setNotice("该项目暂无章节，请先创建。");
          setStatus("ready");
          return;
        }

        const resolvedChapterId = selectedChapterId ?? chapterList[0].id;
        if (selectedChapterId !== resolvedChapterId) {
          setSelectedChapterId(resolvedChapterId);
        }
        const chapter =
          chapterList.find((item) => item.id === resolvedChapterId) ?? chapterList[0];

        setChapterId(chapter.id);

        const workflows = await fetchJson<WorkflowRun[]>(
          `/projects/${project.id}/chapters/${chapter.id}/workflows`,
        );

        const defaultPolished = chapter.latest_text || chapter.source_text;
        setOriginalText(chapter.source_text || "");
        setPolishedText(defaultPolished);
        setFinalText(defaultPolished);
        setFinalDraft(defaultPolished);

        if (workflows.length === 0) {
          setWorkflowId(null);
          setWorkflowStatus(null);
          setReviewRounds([]);
          setReviewItemsByRound(new Map());
          setDecisionInfo(null);
          setNoticeTone("info");
          setNotice("尚未运行流程，当前展示章节原稿与最新文本。");
          setDiscussionText("暂无评审记录。");
          setStatus("ready");
          return;
        }

        const workflow = workflows[0];
        const [stages, rounds, decision] = await Promise.all([
          fetchJson<WorkflowStage[]>(`/workflows/${workflow.id}/stages`),
          fetchJson<ReviewRound[]>(`/reviews/workflows/${workflow.id}/rounds`),
          fetchOptionalJson<Decision>(
            `/reviews/workflows/${workflow.id}/decision`,
          ),
        ]);

        const stageMap = new Map(
          stages.map((stage) => [stage.stage, stage] as const),
        );
        const s2Stage = stageMap.get("S2");
        const s4Stage = stageMap.get("S4");
        const resolvedPolished = s2Stage?.output_text || defaultPolished;
        const resolvedFinal = s4Stage?.output_text || resolvedPolished;

        const reviewEntries = await Promise.all(
          rounds.map(async (round) => {
            const items = await fetchJson<Review[]>(
              `/reviews/rounds/${round.id}/items`,
            );
            return [round.id, items] as const;
          }),
        );
        const itemsByRound = new Map(reviewEntries);

        if (!cancelled) {
          setWorkflowId(workflow.id);
          setWorkflowStatus(workflow.status);
          setPolishedText(resolvedPolished);
          setFinalText(resolvedFinal);
          setFinalDraft(resolvedFinal);
          setReviewRounds(rounds);
          setReviewItemsByRound(itemsByRound);
          setDecisionInfo(decision);
          setDiscussionText(formatReviews(rounds, itemsByRound, decision));
          if (workflow.status === "running") {
            setNoticeTone("info");
            setNotice("流程执行中，内容可能仍在更新。");
          } else {
            setNotice(null);
          }
          setStatus("ready");
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "加载失败");
          setStatus("error");
        }
      } finally {
        if (!cancelled) {
          setIsLoadingChapters(false);
        }
      }
    };

    loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [reloadToken, selectedProjectId, selectedChapterId]);

  const handleRefresh = () => {
    setNoticeTone("info");
    setNotice("正在刷新数据…");
    setReloadToken((value) => value + 1);
  };

  const handleCreateProject = async () => {
    if (!newProjectName.trim() || isSavingProject) {
      return;
    }
    setIsSavingProject(true);
    setNoticeTone("info");
    setNotice("正在创建项目…");
    try {
      const payload = {
        name: newProjectName.trim(),
        description: newProjectDescription.trim() || undefined,
      };
      const created = await postJson<Project>("/projects", payload);
      setNewProjectName("");
      setNewProjectDescription("");
      setSelectedProjectId(created.id);
      setSelectedChapterId(null);
      setNoticeTone("info");
      setNotice("项目已创建，正在加载章节…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "创建失败");
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleCreateChapter = async () => {
    if (!projectId || !newChapterTitle.trim() || isSavingChapter) {
      return;
    }
    setIsSavingChapter(true);
    setNoticeTone("info");
    setNotice("正在创建章节…");
    const orderValue = newChapterOrder.trim();
    const order = orderValue ? Number(orderValue) : undefined;
    try {
      const payload = {
        title: newChapterTitle.trim(),
        order: Number.isFinite(order) ? order : undefined,
        source_text: newChapterText.trim(),
      };
      const created = await postJson<Chapter>(
        `/projects/${projectId}/chapters`,
        payload,
      );
      setNewChapterTitle("");
      setNewChapterOrder("");
      setNewChapterText("");
      setSelectedChapterId(created.id);
      setNoticeTone("info");
      setNotice("章节已创建，正在加载数据…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "创建失败");
    } finally {
      setIsSavingChapter(false);
    }
  };

  const handleSelectProject = (value: string) => {
    if (!value) {
      return;
    }
    setSelectedProjectId(value);
    setSelectedChapterId(null);
    setNoticeTone("info");
    setNotice("项目已切换，正在加载章节…");
  };

  const handleSelectChapter = (value: string) => {
    if (!value) {
      return;
    }
    setSelectedChapterId(value);
    setNoticeTone("info");
    setNotice("章节已切换，正在加载流程…");
  };

  const handleRunWorkflow = async () => {
    if (!projectId || !chapterId || isExecuting) {
      return;
    }

    setIsExecuting(true);
    setNoticeTone("info");
    setNotice("正在创建并执行流程…");

    try {
      const run = await postJson<WorkflowRun>(
        `/projects/${projectId}/chapters/${chapterId}/workflows/run`,
        { mutual_review_enabled: mutualReviewEnabled },
      );
      setWorkflowId(run.id);
      setWorkflowStatus("running");
      await postJson<{ status: string }>(`/workflows/${run.id}/execute`);
      setNoticeTone("info");
      setNotice("流程已完成，正在刷新数据…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "执行失败");
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRestoreSnapshot = async (commit: string, stage: string) => {
    if (!workflowId) {
      return;
    }
    setNoticeTone("info");
    setNotice(`正在回退到 ${stage} 快照…`);
    try {
      await postJson(`/workflows/${workflowId}/snapshots/restore`, {
        commit,
        stage,
      });
      setNoticeTone("info");
      setNotice("回退完成，正在刷新数据…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "回退失败");
    }
  };

  const handleSaveReview = async (reviewId: string, payload: ReviewUpdate) => {
    await patchJson(`/reviews/items/${reviewId}`, payload);
    setNoticeTone("info");
    setNotice("评审已保存。");
    setReloadToken((value) => value + 1);
  };

  const handleAutoReview = async () => {
    if (!workflowId || isAutoReviewing) {
      return;
    }
    setIsAutoReviewing(true);
    setNoticeTone("info");
    setNotice("正在生成 AI 评审…");
    try {
      await postJson(`/reviews/workflows/${workflowId}/auto`);
      setNoticeTone("info");
      setNotice("AI 评审已完成，正在刷新…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "生成失败");
    } finally {
      setIsAutoReviewing(false);
    }
  };

  const handleGenerateDecision = async () => {
    if (!workflowId || isDeciding) {
      return;
    }
    setIsDeciding(true);
    setNoticeTone("info");
    setNotice("正在生成 Codex 复查决策…");
    try {
      await postJson(`/workflows/${workflowId}/decision`);
      setNoticeTone("info");
      setNotice("Codex 复查已完成，正在刷新…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "生成失败");
    } finally {
      setIsDeciding(false);
    }
  };

  const handleFinalize = async () => {
    if (!workflowId || isFinalizing) {
      return;
    }
    setIsFinalizing(true);
    setNoticeTone("info");
    setNotice("正在提交最终稿…");
    try {
      await postJson(`/workflows/${workflowId}/finalize`, {
        final_text: finalDraft || undefined,
      });
      setNoticeTone("info");
      setNotice("最终稿已提交，正在刷新…");
      setReloadToken((value) => value + 1);
    } catch (error) {
      setNoticeTone("error");
      setNotice(error instanceof Error ? error.message : "提交失败");
    } finally {
      setIsFinalizing(false);
    }
  };

  if (status === "loading") {
    return (
      <Card shadow="sm">
        <CardBody className="text-sm text-default-500">正在加载数据…</CardBody>
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Card shadow="sm">
        <CardBody className="space-y-2 text-sm text-danger-600">
          <p>加载失败，请检查后端服务是否启动。</p>
          {errorMessage ? <p>{errorMessage}</p> : null}
        </CardBody>
      </Card>
    );
  }

  const rightContent = useMemo(() => {
    if (activeTab === "final") {
      return <Textarea value={finalText} minRows={8} isReadOnly />;
    }
    return <Textarea value={discussionText} minRows={8} isReadOnly />;
  }, [activeTab, discussionText, finalText]);

  if (status === "empty") {
    return (
      <Card shadow="sm">
        <CardBody className="text-sm text-default-500">
          暂无项目或章节，请先在后端创建数据。
        </CardBody>
      </Card>
    );
  }
  const statusLabel = workflowStatus
    ? workflowStatusLabels[workflowStatus] ?? workflowStatus
    : "未运行";
  const statusColor =
    workflowStatus === "completed"
      ? "success"
      : workflowStatus === "failed"
        ? "danger"
        : workflowStatus === "running"
          ? "warning"
          : workflowStatus === "reviewed"
            ? "secondary"
            : workflowStatus === "review"
              ? "primary"
              : "default";

  return (
    <div className="space-y-4">
      <Card shadow="sm">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-base font-semibold">项目与章节</h3>
            <p className="text-xs text-default-500">
              选择要处理的项目与章节，或直接新建。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip size="sm" variant="flat">
              项目 {projects.length}
            </Chip>
            <Chip size="sm" variant="flat">
              章节 {chapters.length}
            </Chip>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs text-default-500">当前项目</p>
              <Select
                aria-label="选择项目"
                selectedKeys={
                  selectedProjectId ? new Set([selectedProjectId]) : new Set()
                }
                onSelectionChange={(keys) => {
                  const value = Array.from(keys).join("");
                  handleSelectProject(value);
                }}
                className="max-w-[320px]"
              >
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </Select>
              <div className="rounded-lg border p-3 text-xs text-default-500">
                {selectedProjectId
                  ? projects.find((item) => item.id === selectedProjectId)
                      ?.description || "暂无项目描述。"
                  : "请先选择项目。"}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-default-500">当前章节</p>
              <Select
                aria-label="选择章节"
                selectedKeys={
                  selectedChapterId ? new Set([selectedChapterId]) : new Set()
                }
                onSelectionChange={(keys) => {
                  const value = Array.from(keys).join("");
                  handleSelectChapter(value);
                }}
                className="max-w-[320px]"
                isDisabled={!projectId || isLoadingChapters}
              >
                {chapters.map((chapter) => (
                  <SelectItem key={chapter.id} value={chapter.id}>
                    {chapter.title}
                  </SelectItem>
                ))}
              </Select>
              <div className="rounded-lg border p-3 text-xs text-default-500">
                {selectedChapterId
                  ? chapters.find((item) => item.id === selectedChapterId)
                      ?.title || ""
                  : "请先选择章节。"}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-semibold">新建项目</p>
              <Input
                label="项目名称"
                value={newProjectName}
                onValueChange={setNewProjectName}
                placeholder="例如：长篇小说 A"
              />
              <Input
                label="项目描述"
                value={newProjectDescription}
                onValueChange={setNewProjectDescription}
                placeholder="可选"
              />
              <Button
                color="primary"
                radius="sm"
                onPress={handleCreateProject}
                isLoading={isSavingProject}
                isDisabled={!newProjectName.trim()}
              >
                创建项目
              </Button>
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-semibold">新建章节</p>
              <Input
                label="章节标题"
                value={newChapterTitle}
                onValueChange={setNewChapterTitle}
                placeholder="例如：第一章"
              />
              <Input
                label="章节序号（可选）"
                value={newChapterOrder}
                onValueChange={setNewChapterOrder}
                placeholder="留空自动排序"
              />
              <Textarea
                label="原稿内容"
                value={newChapterText}
                minRows={4}
                onValueChange={setNewChapterText}
              />
              <Button
                color="primary"
                radius="sm"
                onPress={handleCreateChapter}
                isLoading={isSavingChapter}
                isDisabled={!projectId || !newChapterTitle.trim()}
              >
                创建章节
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card shadow="sm">
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs text-default-500">流程状态</p>
            <Chip color={statusColor} size="sm" variant="flat">
              {statusLabel}
            </Chip>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="互评开关"
              selectedKeys={new Set([mutualReviewEnabled ? "on" : "off"])}
              onSelectionChange={(keys) => {
                const value = Array.from(keys).join("");
                if (value) {
                  setMutualReviewEnabled(value === "on");
                }
              }}
              size="sm"
              className="max-w-[160px]"
            >
              <SelectItem key="on" value="on">
                互评：开启
              </SelectItem>
              <SelectItem key="off" value="off">
                互评：关闭
              </SelectItem>
            </Select>
            <Button
              color="primary"
              radius="sm"
              onPress={handleRunWorkflow}
              isLoading={isExecuting}
              isDisabled={!projectId || !chapterId}
            >
              运行流程
            </Button>
            <Button
              radius="sm"
              variant="flat"
              onPress={handleAutoReview}
              isLoading={isAutoReviewing}
              isDisabled={!workflowId}
            >
              生成 AI 评审
            </Button>
            <Button
              radius="sm"
              variant="flat"
              onPress={handleGenerateDecision}
              isLoading={isDeciding}
              isDisabled={!workflowId}
            >
              生成 Codex 复查
            </Button>
            <Button radius="sm" variant="flat" onPress={handleRefresh}>
              刷新
            </Button>
          </div>
        </CardBody>
      </Card>

      {notice ? (
        <Card shadow="sm">
          <CardBody
            className={`text-sm ${
              noticeTone === "error" ? "text-danger-600" : "text-default-500"
            }`}
          >
            {notice}
          </CardBody>
        </Card>
      ) : null}

      <SnapshotPanel
        workflowId={workflowId}
        onRestore={handleRestoreSnapshot}
        refreshKey={reloadToken}
      />

      <ReviewPanel
        rounds={reviewRounds}
        itemsByRound={reviewItemsByRound}
        onSave={handleSaveReview}
      />

      <Card shadow="sm">
        <CardHeader className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-base font-semibold">最终稿确认</h3>
            <p className="text-xs text-default-500">可在此手动调整最终文本</p>
          </div>
          <Chip size="sm" variant="flat">
            S4
          </Chip>
        </CardHeader>
        <CardBody className="space-y-3">
          <Textarea
            value={finalDraft}
            minRows={8}
            onValueChange={setFinalDraft}
          />
          <div className="flex gap-2">
            <Button
              color="primary"
              radius="sm"
              onPress={handleFinalize}
              isLoading={isFinalizing}
              isDisabled={!workflowId}
            >
              提交最终稿
            </Button>
            <Button
              radius="sm"
              variant="flat"
              onPress={() => setFinalDraft(finalText)}
            >
              恢复当前版本
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card shadow="sm">
          <CardHeader className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-base font-semibold">原始文档</h3>
              <p className="text-xs text-default-500">S0 输入</p>
            </div>
            <Chip color="default" size="sm" variant="flat">
              原稿
            </Chip>
          </CardHeader>
          <CardBody className="space-y-3">
            <Textarea value={originalText} minRows={10} isReadOnly />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card shadow="sm">
            <CardHeader className="flex items-center justify-between">
              <div className="space-y-1">
                <h3 className="text-base font-semibold">润色文档</h3>
                <p className="text-xs text-default-500">S2 输出</p>
              </div>
              <Chip color="primary" size="sm" variant="flat">
                去 AI 后
              </Chip>
            </CardHeader>
            <CardBody className="space-y-4">
              <Textarea value={polishedText} minRows={10} isReadOnly />
              <div>
                <h4 className="text-xs font-semibold text-default-500">
                  与原稿差异高亮
                </h4>
                <DiffPane leftText={originalText} rightText={polishedText} />
              </div>
            </CardBody>
          </Card>

          <Card shadow="sm">
            <CardHeader className="flex items-center justify-between">
              <div className="space-y-1">
                <h3 className="text-base font-semibold">讨论与最终输出</h3>
                <p className="text-xs text-default-500">
                  Reviewer 讨论 + Codex 主持人
                </p>
              </div>
              <Chip color="secondary" size="sm" variant="flat">
                S4
              </Chip>
            </CardHeader>
            <CardBody className="space-y-4">
              <Tabs
                selectedKey={activeTab}
                onSelectionChange={(key) => setActiveTab(String(key))}
              >
                {tabItems.map((item) => (
                  <Tab key={item.key} title={item.title} />
                ))}
              </Tabs>
              {rightContent}
              <div>
                <h4 className="text-xs font-semibold text-default-500">
                  与润色稿差异高亮
                </h4>
                <DiffPane leftText={polishedText} rightText={finalText} />
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

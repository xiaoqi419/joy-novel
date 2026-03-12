import DocumentWorkspace from "../../components/workspace/DocumentWorkspace";

export default function Workspace() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold">润色工作台</h2>
        <p className="text-sm text-default-500">
          左侧原始文档，右侧润色结果；右侧标签页包含讨论过程与最终输出，并提供差异高亮。
        </p>
      </header>
      <DocumentWorkspace />
    </div>
  );
}

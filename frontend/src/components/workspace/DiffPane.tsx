type DiffPaneProps = {
  leftText: string;
  rightText: string;
};

function diffWords(left: string, right: string) {
  const leftTokens = left.split(/(\s+)/);
  const rightTokens = right.split(/(\s+)/);
  const max = Math.max(leftTokens.length, rightTokens.length);
  const result: { left?: string; right?: string; changed: boolean }[] = [];

  for (let i = 0; i < max; i += 1) {
    const l = leftTokens[i];
    const r = rightTokens[i];
    if (l === r) {
      result.push({ left: l ?? "", right: r ?? "", changed: false });
    } else {
      result.push({ left: l ?? "", right: r ?? "", changed: true });
    }
  }
  return result;
}

export default function DiffPane({ leftText, rightText }: DiffPaneProps) {
  const diff = diffWords(leftText, rightText);

  return (
    <div className="grid gap-3 rounded-lg border bg-background p-3 text-xs lg:grid-cols-2">
      <div className="space-y-1 whitespace-pre-wrap">
        {diff.map((token, index) => (
          <span
            key={`left-${index}`}
            className={token.changed ? "bg-warning-100" : ""}
          >
            {token.left}
          </span>
        ))}
      </div>
      <div className="space-y-1 whitespace-pre-wrap">
        {diff.map((token, index) => (
          <span
            key={`right-${index}`}
            className={token.changed ? "bg-success-100" : ""}
          >
            {token.right}
          </span>
        ))}
      </div>
    </div>
  );
}

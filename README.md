# 小说专用润色流（PolishFlow v1）

## 核心链路（固定）
Claude Code 强制规则润色 → humanizer-zh 去 AI → 人工复核 → AI 圆桌复检（3 Reviewer + Codex 主持人）

## 阶段与产物
- S0 收件与约束冻结：input.md / constraints.yaml / glossary.yaml
- S1 Claude 强制规则润色：stage1_claude.md + change_log + questions
- S2 humanizer-zh 去 AI：stage2_humanized.md + notes
- S3 人工复核：stage3_human_review.md + stage3_patch.md（可选）
- S4 AI 圆桌复检：reviewer1-3 + consensus + decision

## 当前开发进度
- 后端：S0–S2 执行 + 评审回合创建 + Git 快照回退 + Codex 复查 + 手动定稿 API 已完成
- 前端：工作台已接入流程运行、评审编辑、快照回退、决策与定稿提交
- 新增：项目/章节选择与创建、互评开关、AI 自动评审（主评回合）

## 未完成/待完善
- Codex 决策解析与回炉路由（按评分回到 S1/S2/S3）
- AI 自动互评回合（mutual reviewer）
- 流程历史列表与阶段日志查看
- 后台异步队列/并发限制（当前 /execute 为同步）
- Alembic 首次迁移（revision 生成）

## 通过条件
- 总分 ≥ 85，且无一票否决项

## 回炉路由
- 结构/规则问题 → 回到 S1
- AI 腔明显 → 回到 S2
- 事实/设定/风险 → 回到 S3

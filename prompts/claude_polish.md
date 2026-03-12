# Claude 强制规则润色（S1）

## 输入
- input.md
- constraints.yaml
- rules/novel_style.md
- rules/novel_glossary.yaml

## 任务
1. 在不改变剧情事实、人物立场、设定与伏笔前提下润色。
2. 叙述动作化，减少解释腔；对白必须像现场人话。
3. 结尾必须落画面/情绪/悬念，禁止总结句。
4. 不确定信息原样保留并标注疑点。

## 输出（必须三件套）
- stage1_claude.md（润色稿）
- stage1_change_log.md（按段落列改动要点）
- stage1_questions.md（疑点/需人工确认）

## 禁止
- 新增情节、人物或设定
- 改变事件顺序与因果
- 作者讲解/总结腔

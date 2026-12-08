# SkillForge 匠传

把企业资深员工的隐性经验，整理成可安装、可执行、可验证、可追溯的 Skill。

SkillForge 面向企业经验传承与业务流程执行。设备故障、客户投诉和投标评审等经验先被整理成结构化经验卡片，再编译为带工作流、风险规则、证据要求和测试用例的 Skill 包。新员工使用 Agent 按证据逐步执行，并保留完整会话记录。

> 当前仓库是用于华为 ICT 大赛展示的**前端交互原型**。交互、Agent、语音识别和华为云服务使用演示数据模拟，尚未连接生产后端。页面中的所有效率指标均标注为演示目标，不代表现场实测结果。

![SkillForge 工作台](screenshots/01-工作台.png)

## 在线演示

<https://ruiyi-yi.github.io/skillforge-jiangchuan/>

## 演示内容

- 工作台：故障卡片、Skill、测试场景和安全指标；
- 经验采集：模拟录音、ASR 转写、结构化追问和现场证据；
- 卡片审核：原始证据、故障卡片、风险等级和停止条件；
- Skill 工坊：Skill 包结构、质量门和可审计元数据；
- 企业场景：客户投诉升级和投标评审如何复用同一套经验机制；
- 现场诊断：一次一问、证据分支和安全门升级；
- 质量评测：首次修复率、专家介入、回归测试和版本迭代。

完整页面截图位于 [`screenshots/`](screenshots/)。

## 本地运行

不需要安装前端依赖：

```bash
python3 -m http.server 8000
```

打开 <http://localhost:8000>。

macOS 也可以双击 `start-demo.command`。

## 直接进入关键页面

- 工作台：`/#overview`
- 经验采集：`/#capture`
- 卡片审核：`/#review`
- Skill 工坊：`/#skills`
- 企业场景：`/#enterprise`
- 现场诊断：`/#diagnosis`
- 质量评测：`/#analytics`
- 自动演示：`/?autoplay=1`

## 设计方向

界面采用“设备维护档案 / 车间工作记录”的视觉方向，而不是通用 SaaS 科技大屏：

- 纸张灰、石墨色和低饱和绿色构成基础色；
- 锈红用于主要操作，琥珀色只表示安全提醒；
- 标题使用宋体，数据与控件使用无衬线字体；
- 以细线、编号和分组表达流程，减少装饰性渐变与浮夸卡片；
- 故障记录使用实体档案的排版隐喻，强调来源、审核和停止条件。

设计契约与渲染证据见 [`docs/design-evidence.json`](docs/design-evidence.json)。

## 技术架构

![技术架构](docs/architecture.png)

计划中的运行架构：

| 层 | 华为云服务 | 职责 |
|---|---|---|
| 研发与部署 | CodeArts | Repo、代码智能体、测试、构建、Pipeline 与部署 |
| 交互 | PWA / Web | 语音、文字、拍照、卡片审核和分步排查 |
| AI | ASR、OCR、ModelArts | 转写、识别、抽取、检索和离线评测 |
| 业务 | ECS/CCE、API Gateway、IAM | API、租户隔离、权限和审计 |
| 数据 | RDS、Redis、OBS | 业务与版本、会话缓存、原始证据 |
| 异步 | FunctionGraph | 转写回调、打包、批量评测和报告生成 |

## Skill 包

示例位于 [`examples/first-layer-adhesion/`](examples/first-layer-adhesion/)：

```text
first-layer-adhesion/
  manifest.json
  SKILL.md
  workflow.yaml
  guardrails.yaml
  references/card.json
  tests/cases.jsonl
```

Skill 与普通知识库的关键区别：

1. 绑定设备、版本、责任人和风险等级；
2. 规定前置条件、检查分支、完成证据和停止条件；
3. 发布前执行 Schema 校验和黄金测试；
4. 会话必须记录所用 Skill 版本；
5. 失败会话进入专家纠错队列并产生新版本。

## 安全边界

- 系统辅助排查，不直接控制设备；
- L2/L3 操作要求组织授权或停止升级；
- 冒烟、焦糊味、异常振动、线缆损伤和喷嘴刮床等信号触发安全门；
- 不替代设备操作规程、现场安全管理、厂家售后或持证人员；
- 真实客户数据不应在未授权情况下进入公共训练集或开源样例。

## 状态与路线

- [x] 七页面交互原型；
- [x] 响应式桌面端与手机端布局；
- [x] 故障卡片、Skill 包和诊断状态机示例；
- [x] 安全门、版本记录和评测看板；
- [x] 客户投诉和投标评审企业场景扩展；
- [x] GitHub Pages 静态部署配置；
- [ ] 华为云后端与真实 ASR/OCR/模型调用；
- [ ] 真实设备故障卡片的专家审核；
- [ ] 30 场景评测与交错计时实验；
- [ ] 中小企业试点。

## 许可

代码和示例采用 [MIT License](LICENSE)。真实客户数据、设备手册、现场照片和音视频不随仓库发布。

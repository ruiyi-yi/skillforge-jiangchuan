# 架构说明

![技术架构](architecture.png)

当前仓库实现交互层和演示状态机。生产版本可按以下边界接入华为云：

- CodeArts：代码仓库、需求工作项、代码智能体、测试、构建、Pipeline 与部署；
- ASR / OCR：经验口述、现场提问和设备屏幕识别；
- ModelArts：大模型推理、结构化抽取、向量检索和离线评测；
- RDS for PostgreSQL：故障卡片、Skill、版本、审批、会话和审计；
- Redis：会话状态、候选 Skill 索引、限流和任务进度；
- OBS：语音、视频、照片、手册页和 Skill 导出包；
- FunctionGraph：转写后处理、Skill 打包、批量评测和报告生成；
- ECS/CCE、API Gateway、IAM：应用服务、统一入口和权限。

生产实现不得让模型绕过 Skill 状态机、证据要求、风险规则或人工升级条件。

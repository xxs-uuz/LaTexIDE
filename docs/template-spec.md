# TexProject 模板包格式说明

## 1. 目标

模板包负责把统一的数据结构转换为具体的报告版式。MVP 阶段模板包需要做到：

- 支持研究/调研报告
- 支持技术方案报告
- 与模块系统解耦
- 可独立扩展
- 可被非核心开发者维护

## 2. 模板包目录结构

每个模板都作为一个独立目录存在，建议结构如下：

```text
templates/
└─ research_general_v1/
   ├─ manifest.yaml
   ├─ schema.yaml
   ├─ layout.tex.j2
   ├─ cover.tex.j2
   ├─ text.tex.j2
   ├─ table.tex.j2
   ├─ chart.tex.j2
   ├─ figure.tex.j2
   ├─ topology.tex.j2
   ├─ code.tex.j2
   ├─ references.tex.j2
   ├─ appendix.tex.j2
   └─ preview.png
```

## 3. 模板包职责划分

模板包只负责：

- 版式
- 字体样式
- 标题结构
- 页眉页脚
- 各模块的 LaTeX 渲染片段

模板包不负责：

- 业务逻辑
- 数据清洗
- 图表计算
- 文件导入
- 界面交互

## 4. manifest.yaml

`manifest.yaml` 用于描述模板的元信息。

示例：

```yaml
id: "research_general_v1"
name: "研究与调研报告"
category: "research"
version: "1.0.0"
description: "适用于社会调研、科学研究和数据分析类报告"
page_size: "A4"
language: "zh-CN"
citation_style: "gbt7714"
supported_sections:
  - text
  - table
  - chart
  - figure
  - topology
  - code
  - references
  - appendix
required_fields:
  - title
  - author
  - organization
  - date
```

建议字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 模板唯一标识 |
| `name` | string | 是 | 模板名称 |
| `category` | string | 是 | 模板类别 |
| `version` | string | 是 | 模板版本 |
| `description` | string | 否 | 模板说明 |
| `page_size` | string | 否 | 纸张规格 |
| `language` | string | 否 | 语言 |
| `citation_style` | string | 否 | 默认引文样式 |
| `supported_sections` | list | 是 | 支持的模块类型 |
| `required_fields` | list | 是 | 文档级必填字段 |

## 5. schema.yaml

`schema.yaml` 用于约束模板实际需要哪些字段。

示例：

```yaml
document_fields:
  - key: "title"
    type: "string"
    required: true
  - key: "subtitle"
    type: "string"
    required: false
  - key: "author"
    type: "string"
    required: true
  - key: "organization"
    type: "string"
    required: true
  - key: "abstract"
    type: "text"
    required: false

section_rules:
  text:
    required_fields: ["content"]
  table:
    required_fields: ["source"]
  chart:
    required_fields: ["source", "chart_type", "x", "y"]
  topology:
    required_fields: ["nodes", "edges"]
  code:
    required_fields: ["language", "content"]
  references:
    required_fields: ["bib_source"]
```

## 6. 模板渲染结构

建议渲染顺序如下：

1. 文档基础宏包与全局设置
2. 封面
3. 摘要
4. 目录
5. 各章节模块
6. 参考资料
7. 附录

`layout.tex.j2` 作为总入口，负责拼接所有局部模板。

## 7. 两套首版模板的默认要求

### 7.1 research_general_v1

适用场景：

- 社会调研
- 科学研究
- 数据分析报告

版式重点：

- 摘要和关键词
- 图表编号
- 参考资料
- 数据分析章节
- 附录

默认章节建议：

1. 封面
2. 摘要
3. 关键词
4. 目录
5. 研究背景
6. 方法
7. 数据与结果
8. 分析与讨论
9. 结论与建议
10. 参考资料
11. 附录

### 7.2 technical_solution_v1

适用场景：

- 工程技术方案
- 架构设计说明
- 实施方案

版式重点：

- 背景与目标
- 架构说明
- 拓扑图
- 参数表
- 实施计划
- 风险分析

默认章节建议：

1. 封面
2. 摘要
3. 目录
4. 项目背景
5. 现状分析
6. 建设目标
7. 总体方案
8. 架构与拓扑
9. 实施计划
10. 风险分析
11. 结论
12. 附录

## 8. 模板与模块关系

模板必须兼容统一模块结构，但可以决定：

- 模块标题的样式
- 图表题注样式
- 代码块样式
- 页眉页脚
- 章节编号形式

模板不应改变模块核心字段含义。

## 9. 模板兼容规则

新增模板时应遵守：

1. 不修改既有字段语义
2. 不依赖界面层逻辑
3. 缺失可选模块时仍能编译
4. 对未知模块给出明确忽略或报错策略

## 10. 版本策略

模板采用语义化版本号：

- 主版本变化：不兼容修改
- 次版本变化：新增兼容能力
- 修订版本变化：排版修复与小改动

示例：

- `research_general_v1.0.0`
- `technical_solution_v1.0.0`

## 11. 模板开发建议

MVP 阶段模板开发应优先考虑：

- 中文排版稳定
- 目录生成稳定
- 图表与表格插入稳定
- 报错信息可定位
- 尽量减少复杂宏包依赖

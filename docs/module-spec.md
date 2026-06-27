# TexProject 模块数据格式说明

## 1. 设计目标

模块系统是 TexProject 的核心。所有文档内容都通过模块表达，而不是让用户直接编辑 LaTeX。

模块系统需要满足以下要求：

- 统一数据结构
- 便于可视化编辑
- 便于模板渲染
- 便于扩展新模块
- 能覆盖研究/调研与技术方案两类核心场景

## 2. 文档总结构

一个项目由文档元数据和模块列表组成。

```yaml
document:
  id: "proj-001"
  template: "research_general_v1"
  category: "research"
  title: "示例报告"
  subtitle: "副标题"
  author: "张三"
  organization: "示例单位"
  department: "研究部"
  date: "2026-06-25"
  confidentiality: "内部"
  keywords: ["调研", "分析"]
  abstract: "这是摘要。"

sections:
  - type: "text"
    title: "研究背景"
    level: 1
    content: "正文内容"
```

## 3. 公共字段

所有模块都支持以下公共字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `type` | string | 是 | 模块类型 |
| `title` | string | 否 | 模块标题 |
| `level` | int | 否 | 章节层级，常用为 1 到 3 |
| `caption` | string | 否 | 图、表、代码等说明文字 |
| `label` | string | 否 | 用于交叉引用 |
| `visible` | bool | 否 | 是否显示，默认 `true` |
| `style` | string | 否 | 模块样式 |
| `notes` | string | 否 | 内部备注，不参与渲染 |

## 4. 核心模块

MVP 先实现八个核心模块。

### 4.1 text

用于普通正文和说明性内容。

```yaml
type: "text"
title: "项目背景"
level: 1
content: "这里是正文内容。"
style: "normal"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `content` | string | 是 | 正文内容 |
| `style` | string | 否 | 正文样式，如 `normal` 或 `quote` |

### 4.2 table

用于从数据源生成表格。

```yaml
type: "table"
title: "设备清单"
level: 1
source: "assets/device_list.xlsx"
sheet: "Sheet1"
columns: ["名称", "型号", "数量"]
caption: "一期设备清单"
style: "three_line"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `source` | string | 是 | 数据文件路径 |
| `sheet` | string | 否 | xlsx 工作表名 |
| `columns` | list | 否 | 指定展示列 |
| `style` | string | 否 | 表格样式 |

### 4.3 chart

用于根据 `xlsx/csv` 生成图表。

```yaml
type: "chart"
title: "问卷结果统计"
level: 1
source: "assets/survey.csv"
chart_type: "bar"
x: "category"
y: ["count"]
caption: "问卷结果柱状图"
theme: "official_blue"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `source` | string | 是 | 数据文件路径 |
| `sheet` | string | 否 | xlsx 工作表名 |
| `chart_type` | string | 是 | 图表类型 |
| `x` | string | 是 | 横轴字段 |
| `y` | list | 是 | 纵轴字段列表 |
| `theme` | string | 否 | 图表主题 |

支持的首批图表类型：

- `bar`
- `line`
- `pie`
- `scatter`

### 4.4 figure

用于插入图片。

```yaml
type: "figure"
title: "现场照片"
level: 1
source: "assets/site_01.jpg"
caption: "现场照片"
width: "0.75\\textwidth"
alignment: "center"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `source` | string | 是 | 图片路径 |
| `width` | string | 否 | LaTeX 宽度参数 |
| `alignment` | string | 否 | 对齐方式 |

### 4.5 topology

用于流程图、结构图、基础拓扑图。

```yaml
type: "topology"
title: "系统拓扑"
level: 1
layout: "left_to_right"
nodes:
  - id: "n1"
    label: "核心交换机"
    kind: "switch"
  - id: "n2"
    label: "防火墙"
    kind: "firewall"
edges:
  - from: "n1"
    to: "n2"
    label: "主链路"
caption: "目标系统拓扑图"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `layout` | string | 否 | 布局方向 |
| `nodes` | list | 是 | 节点列表 |
| `edges` | list | 是 | 连线列表 |

节点建议字段：

- `id`
- `label`
- `kind`
- `group`

连线建议字段：

- `from`
- `to`
- `label`
- `style`

### 4.6 code

用于插入代码块。

```yaml
type: "code"
title: "数据清洗脚本"
level: 1
language: "python"
content: |
  import pandas as pd
  df = pd.read_excel("data.xlsx")
  print(df.head())
caption: "示例脚本"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `language` | string | 是 | 代码语言 |
| `content` | string | 是 | 代码内容 |

### 4.7 references

用于生成参考资料列表。

```yaml
type: "references"
title: "参考资料"
level: 1
style: "gbt7714"
bib_source: "refs/references.bib"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `style` | string | 否 | 引用样式 |
| `bib_source` | string | 是 | `.bib` 文件路径 |

### 4.8 appendix

用于附录或附件列表。

```yaml
type: "appendix"
title: "附录"
level: 1
items:
  - name: "原始数据表"
    file: "assets/raw_data.xlsx"
  - name: "补充说明"
    file: "assets/notes.pdf"
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items` | list | 是 | 附录项目列表 |

## 5. 模块扩展原则

新增模块时，应遵守以下规则：

1. 先继承公共字段
2. 再定义专属字段
3. 保持输入结构稳定
4. 保持渲染逻辑独立
5. 尽量通过模板扩展而不是破坏旧字段

## 6. 模块校验规则

模块保存或编译前，应至少校验：

- 类型是否合法
- 必填字段是否缺失
- 文件路径是否存在
- `xlsx` 对应 sheet 是否存在
- 图表字段映射是否可用
- 拓扑图节点与连线是否完整

## 7. 首版限制

MVP 中暂不支持：

- 富文本任意样式混排
- 复杂子图组合
- 高级拓扑自动布局调优
- 交互式图表
- 复杂公式编辑器

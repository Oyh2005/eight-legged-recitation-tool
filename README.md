# 面试八股背诵器

一个本地运行的面试题背诵小工具。它会把 PDF 资料抽取成题卡，支持按章节选择、顺序背诵、随机背诵、搜索、标记已会/难题，以及长答案分页显示。

## 功能

- 按章节背诵：C++、Linux、MySQL、操作系统、计算机网络等
- 顺序模式和随机模式
- 显示/隐藏答案
- 长答案自动分页，避免一次性铺满页面
- 搜索题目和答案
- 搜索结果高亮
- 设置熟练度：陌生、模糊、基本会、熟练
- 根据熟练度自动安排下次复习时间
- 标记难题
- 只看到期、隐藏熟练、只看难题
- 页面角落显示快捷键提示
- 移动端底部操作区优化
- 浏览器本地保存背诵进度

## 快速开始

先确保已经安装 Node.js。

```powershell
npm install
npm run start
```

然后打开：

```text
http://localhost:5173
```

如果 5173 端口被占用，启动脚本会自动尝试后面的端口，终端里会显示实际访问地址。

## 数据结构

题库不是全部塞在一个大 JSON 文件里，而是按章节拆分：

```text
data/
  manifest.json
  chapters/
    cpp.json
    linux.json
    mysql.json
    network.json
    os.json
pdfs/
  C++ 面试题速记通关版 _ 面试刷题 mianshiya.com.pdf
  Linux 系统面试题速记通关版 _ 面试刷题 mianshiya.com.pdf
```

`data/manifest.json` 是章节目录，记录每个章节的标题、来源 PDF、题目数量和章节文件路径。

`data/chapters/*.json` 是具体章节题库，每个文件大致长这样：

```json
{
  "id": "cpp",
  "title": "C++",
  "source": "C++ 面试题速记通关版 _ 面试刷题 mianshiya.com.pdf",
  "count": 112,
  "cards": [
    {
      "id": "cpp-1",
      "title": "C++中值传递和引用传递的区别？",
      "body": "答案内容..."
    }
  ]
}
```

`data/extract-report.json` 是抽取质量报告，执行 `npm run extract` 后会生成。它会记录每章题目数量、答案长度、空答案、超长答案、疑似异常标题等信息。

## 新增章节

把新的 PDF 放到 `pdfs/` 目录，比如：

```text
pdfs/计算机组成原理.pdf
```

然后执行：

```powershell
npm run extract
```

脚本会自动：

- 扫描 `pdfs/` 目录下所有 PDF
- 从 PDF 文件名生成章节名
- 抽取题目和答案
- 生成/更新 `data/manifest.json`
- 生成/更新 `data/chapters/*.json`
- 生成/更新 `data/extract-report.json`
- 如果抽取中途失败，会保留上一次成功生成的题库

刷新网页后，新章节会自动出现在章节下拉框里，不需要修改 `index.html`。

## 推荐的 PDF 格式

为了让 `npm run extract` 更稳定地识别题目和答案，推荐把资料整理成“文本型 PDF + 题目独占一行 + 答案紧跟题目”的格式。

最推荐的结构：

```text
什么是用户态和内核态？
操作系统为了保护系统资源，会把运行环境划分为用户态和内核态。
用户态只能访问受限资源，内核态拥有更高权限。
当程序需要读写文件、网络通信时，会通过系统调用进入内核态。

什么是进程和线程的区别？
进程是资源分配的基本单位，线程是 CPU 调度的基本单位。
同一个进程内的线程共享地址空间和资源。
```

也就是：

```text
题目一行
答案若干行

题目一行
答案若干行
```

题目建议写成这些形式：

```text
什么是 xxx？
xxx 有哪些特点？
xxx 和 yyy 的区别是什么？
如何实现 xxx？
说说 xxx 的原理？
1. 什么是 xxx？
Q1: 什么是 xxx？
问：什么是 xxx？
```

尽量避免这些格式：

```text
什么是进程？进程是资源分配的基本单位...
```

题目和答案在同一行，脚本不容易判断哪里是题目、哪里是答案。

```text
什么是用户态
和内核态？
```

题目跨行，可能导致识别失败。

```text
为什么会这样？
这是因为...
```

如果这只是答案中的一句话，可能会被误识别成下一道题。可以改成：

```text
原因是：
这是因为...
```

排版建议：

- 使用真正的文字型 PDF，不要使用截图型 PDF
- 一题一个明确题目行
- 题目最好以问号结尾
- 答案紧跟题目
- 两题之间空一行
- 尽量单栏排版，不要多栏混排
- 不要把页眉、页脚、广告、网址混在正文里
- 不要让题目跨页断开
- 答案里的编号可以使用 `1）2）3）`

推荐文件名保持简单：

```text
计算机组成原理.pdf
数据库.pdf
Java并发.pdf
```

一句话总结：题目独占一行，答案紧跟题目，下一题再独占一行。

## 手动编辑题库

如果抽取效果不理想，可以直接编辑对应章节文件：

```text
data/chapters/mysql.json
```

每张卡片只需要保留三个核心字段：

```json
{
  "id": "mysql-1",
  "title": "题目",
  "body": "答案"
}
```

注意：如果手动新增或删除卡片，最好同步修改该章节文件里的 `count`，以及 `data/manifest.json` 中对应章节的 `count` 和 `totalCards`。

## 常用命令

```powershell
npm run start
```

启动本地网页服务。

```powershell
npm run extract
```

重新从 `pdfs/` 目录里的 PDF 生成章节题库。

## 快捷键

网页支持这些快捷键：

```text
空格：显示/隐藏答案
← / →：上一题/下一题
[ / ]：答案上一页/下一页
```

快捷键提示也会显示在页面右下角。移动端会隐藏这个提示，并把主要操作按钮固定在更容易点击的位置。

## 文件说明

- `index.html`：背诵器页面和交互逻辑
- `data/manifest.json`：章节清单
- `data/chapters/`：按章节拆分的题库
- `data/extract-report.json`：PDF 抽取质量报告
- `pdfs/`：源 PDF 资料
- `scripts/server.mjs`：本地静态服务器
- `scripts/extract-pdfs.mjs`：PDF 抽取脚本
- `package.json`：项目命令和依赖

## PDF 抽取逻辑说明

抽取脚本是 `scripts/extract-pdfs.mjs`，通过下面的命令运行：

```powershell
npm run extract
```

这个命令实际来自 `package.json`：

```json
{
  "scripts": {
    "extract": "node scripts/extract-pdfs.mjs"
  }
}
```

也就是说，`extract` 是 npm 脚本别名，真正执行的是 `scripts/extract-pdfs.mjs`。

### 整体流程

1. 扫描 `pdfs/` 目录下所有 `.pdf` 文件。
2. 每个 PDF 被当成一个章节。
3. 根据 PDF 文件名生成章节标题和章节 id。
4. 使用 `pdf-parse` 把 PDF 内容抽成纯文本。
5. 清洗文本，去掉页码、网址、来源说明、宣传语等无关内容。
6. 按规则识别“题目行”。
7. 从一个题目行开始，到下一个题目行之前的内容，作为这道题的答案。
8. 如果题目识别数量太少，就按段落进行兜底切分。
9. 每个章节写入一个 JSON 文件。
10. 更新 `data/manifest.json`，让网页知道有哪些章节。
11. 生成 `data/extract-report.json`，方便检查抽取质量。

抽取过程使用临时目录生成新题库，只有所有 PDF 都抽取成功后，才会替换正式的 `data/chapters/`、`data/manifest.json` 和 `data/extract-report.json`。如果中途报错，比如依赖缺失、PDF 损坏或脚本异常，上一次成功生成的题库会保留下来。

### 章节名和文件名

脚本会从 PDF 文件名里清理掉常见后缀，例如：

```text
MySQL 面试题速记通关版 _ 面试刷题 mianshiya.com.pdf
```

会被清理成章节标题：

```text
MySQL
```

再生成章节 id：

```text
mysql
```

最终写入：

```text
data/chapters/mysql.json
```

对于脚本不认识的新中文章节，比如 `计算机组成原理.pdf`，它会自动生成一个稳定的章节 id，例如：

```text
data/chapters/chapter-xxxx.json
```

页面不依赖固定章节名，只要 `manifest.json` 里记录了它，就会自动显示在章节下拉框里。

### 题目识别规则

脚本里的 `looksLikeQuestion(line)` 用来判断某一行是否像题目。

它主要识别这些形式：

```text
什么是用户态和内核态？
C++中值传递和引用传递的区别？
说说 TCP 拥塞控制的步骤？
1. xxx
Q1: xxx
问：xxx
```

判断依据包括：

- 行尾是否有问号
- 是否以“什么是”“如何”“为什么”“有哪些”“说说”“介绍”等词开头
- 是否像编号题目，例如 `1. xxx`、`Q1: xxx`
- 是否包含面试题高频词，例如“区别”“原理”“作用”“流程”“机制”“索引”“事务”“锁”“协议”等

### 切分题目和答案

脚本会逐行扫描 PDF 文本：

```text
题目 A
答案 A 第 1 行
答案 A 第 2 行
题目 B
答案 B
```

然后切成两张卡片：

```json
[
  {
    "title": "题目 A",
    "body": "答案 A 第 1 行\n答案 A 第 2 行"
  },
  {
    "title": "题目 B",
    "body": "答案 B"
  }
]
```

换句话说：第一行是题目，后面的内容一直到下一个题目之前，都算当前题目的答案。

### 兜底切分

有些 PDF 排版比较乱，题目行可能不容易识别。脚本里有一个兜底规则：

```js
const rawCards = questionCards.length >= 8
  ? questionCards
  : splitByParagraphs(text);
```

如果一个 PDF 识别出的题卡少于 8 张，脚本会认为识别效果不可靠，于是改用段落切分。

段落切分的效果不如题目识别精准，但可以避免整个 PDF 只生成一两张超长卡片。

### 输出结果

每个章节文件结构如下：

```json
{
  "id": "mysql",
  "title": "MySQL",
  "source": "MySQL 面试题速记通关版 _ 面试刷题 mianshiya.com.pdf",
  "count": 76,
  "cards": [
    {
      "id": "mysql-1",
      "title": "MySQL的DoublewriteBuffer是什么？",
      "body": "答案内容..."
    }
  ]
}
```

总目录文件 `data/manifest.json` 结构如下：

```json
{
  "generatedAt": "2026-06-21T16:56:15.021Z",
  "totalCards": 264,
  "chapters": [
    {
      "id": "mysql",
      "title": "MySQL",
      "source": "MySQL 面试题速记通关版 _ 面试刷题 mianshiya.com.pdf",
      "file": "chapters/mysql.json",
      "count": 76
    }
  ]
}
```

质量报告文件 `data/extract-report.json` 会记录类似信息：

```json
{
  "totalCards": 264,
  "summary": {
    "emptyAnswers": 0,
    "veryLongAnswers": 2,
    "suspiciousTitles": 0
  },
  "chapters": [
    {
      "id": "mysql",
      "title": "MySQL",
      "count": 76,
      "bodyLength": {
        "min": 80,
        "max": 1800,
        "average": 520
      },
      "issues": {
        "emptyAnswers": [],
        "veryLongAnswers": [],
        "suspiciousTitles": []
      }
    }
  ]
}
```

如果 `veryLongAnswers` 很多，通常表示多个题目的答案可能被合并了。如果 `emptyAnswers` 不为空，说明有题目没有抽到答案。如果 `suspiciousTitles` 不为空，说明某些标题太短或太长，可能需要手动检查。

### 注意事项

这个抽取逻辑是规则抽取，不是 AI 理解 PDF。

如果 PDF 排版清晰、题目格式规整，抽取效果会比较好。如果 PDF 有复杂排版、题目断行、答案和题目混在一起，就可能出现：

- 多个题目被合并到一张卡片
- 一个答案被拆成多张卡片
- 某些宣传文字被误识别进题库

遇到这种情况，可以直接手动编辑对应的 `data/chapters/*.json` 文件修正。

# ONE MORE Timetable

ONE MORE / 顽魔团课周表的静态网站，提供按日期浏览、教练与课程类型筛选、课程详情和训练计划入口。

## 本地预览

```bash
python3 -m http.server 4173
```

打开 `http://127.0.0.1:4173/`。

## 文件结构

- `index.html`：课表页面结构。
- `courses.js`：唯一课程数据源，包含 7 天课程与训练计划链接。
- `plans.js`：训练计划正文数据，供课程详情和“今日训练”直接展示。
- `app.js`：日期切换、组合筛选、时间/类型排列、筛选抽屉和课程详情交互。
- `styles.css`：课表页视觉与响应式样式。
- `plan-*.html`：现有训练计划页。
- `plan.css`：训练计划页共享样式。

## 更新课表

编辑 `courses.js` 中的 `ONE_MORE_DATA.days`。每天按 `band` 分为上午、下午、晚上；课程字段为：

```js
{
  band: "上午",
  category: "CrossFit",
  coach: "Beast",
  track: "t",
  start: "07:15",
  end: "08:15",
  title: "CrossFit 常规课",
  level: 0,
  planUrl: "plan-1221.html"
}
```

`track` 为 `y`（瑜伽 / 普拉提）或 `t`（体能与运动表现）；`level` 为 `0`–`3`；没有训练计划时 `planUrl` 使用 `null`。同一 `planUrl` 对应同一份训练计划；同一天存在多个不同计划时，右侧会按计划分别展示。

修改训练计划正文时，可同步更新 `plans.js` 和对应的 `plan-*.html` 独立详情页。

## 部署

仓库为纯静态站点，可直接通过 GitHub Pages 发布仓库根目录。当前页面与计划链接均使用相对路径，不需要构建命令。

### 微信分享前必做：把 OG 图片路径转绝对 URL

微信抓取分享卡片时读取的是**静态 HTML 源码**，相对路径的 `og:image` 会被判空，导致卡片无配图。每次部署前先运行：

```bash
# 默认使用 GitHub Pages 地址，可按需传自定义域名
python3 tools/inject-abs-og.py
# 例如自定义域名：python3 tools/inject-abs-og.py https://onemore.example.com
```

该脚本会把所有页面里相对路径的 `og:image` / `twitter:image` 转成绝对 URL，并给空的 `og:url` 填入当前页面地址。脚本幂等，可重复执行（已是绝对 URL 的不会重复处理）。

### 微信分享能力说明

- **分享浮层**：每页右下角「分享」按钮，支持复制链接、系统转发、生成带二维码的分享海报。纯静态实现，无需后端。
- **OG 卡片**：页面已内置 `og:title` / `og:description` / `og:image` / `og:url`，微信内置浏览器转发时自动生成带图卡片。
- **微信内引导**：检测到微信 UA 时，分享面板提示使用右上角「···」→「转发」；该方式由微信读取 OG 标签生成卡片。
- **登录/自定义卡片签名**（可选扩展）：微信 JS-SDK 自定义转发标题/图片/链接需要后端用 `appsecret` 换取 `access_token` 并签名，纯静态无法完成。后续可接 WorkBuddy 云服务在 `wechat-share.js` 的 `cfg.onReady` 回调中补 `wx.config`。

## 周次与原件管理

- 网站根目录展示最新周。每周更新前保存完整快照到 archive/YYYY-MM-DD/，日期取该周周一。保留课程数据、计划正文、独立计划页、脚本和样式，禁止覆盖其他周次。
- 原始课表和 PDF 放到项目的 local-data/YYYY-MM-DD/sources/，分页图放到同周 pages/，临时产物放到 work/。这些目录只在本机保存，不部署到 Pages。不要输出到桌面。
- 旧版桌面分页图恢复工具为 tools/collect-week2.py。仅处理编号 01 到 73 的 course-plan-week2 图片。核对成功后移入用户废纸篓，文件冲突时停止。

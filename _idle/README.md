# Idle

山水主页 [idlecloud.me](https://idlecloud.me/) 的源码和公开内容在这个目录。仓库根目录仍由学术主页使用。Cloudflare 只应上传 `_idle/dist/` 里的成品。旧版 `idle/index.html` 保留作 GitHub Pages 的独立备份。

## 写作与维护

| 你想更新什么 | 修改哪个文件 | 页面如何呈现 |
| --- | --- | --- |
| 一篇文章 | `content/posts/YYYY-MM-DD-slug.md` | 左岸最近四篇各有一处水纹。正文底部可进入全部文章。 |
| 关于我 | `content/about.md` | 填入内容后，研究区原有的学位帽打开个人介绍，文末保留学术主页、论文、CV 和 GitHub。 |
| 研究项目 | `content/projects.json` | 右岸四个项目按 `updated` 从新到旧排列。保留四项精选，完整项目见 GitHub。 |
| 交互和样式 | `src/` | 修改绘制和手势逻辑后用下方命令验证。 |

文章和介绍都以一行 `# 标题` 开头，空一行再写 Markdown 正文。支持段落、列表、链接、引用、代码块和表格。原生 HTML 按文本显示。链接使用完整网址或从站点根目录起算的路径。构建只生成页面，未配置本地图片目录。

文件名用实际发布日期和简短的英文标识。譬如 `2026-12-29-example.md` 对应 `/blog/example/`。标题和日期都能修改。保留 `example` 这一段就能保留原链接。标识限小写字母、数字和中划线，不能重复。第一篇发布后生成 `/blog/`。个人介绍留空时不会生成 `/about/`，原学术入口继续可用。

文章如果也和某个项目有关，在该项目的 JSON 对象里增加 `"post": "example"` 即可。展开项目后，点项目名可读原文，斜箭头仍指向仓库。没有关联文章就省略 `post`。标题、日期和正文始终只维护一份。

仓库公开，提交记录也公开。草稿、未公开工作和私人资料放在仓库外。日期只控制排序，未来日期也会随提交立即公开。`drafts/` 和以下划线起名的文章文件已在本目录忽略，不要强制提交。

## 本地检查

在网站仓库的 `_idle/` 下运行。Node 版本见 `.node-version`。预览命令使用 Python 3，也可以用任意静态服务器托管 `dist/`。

```sh
npm ci
npm run build
npm run preview
```

访问 [本地预览](http://127.0.0.1:8000/)。预览期间修改文件后，在另一个终端运行 `npm run build` 并刷新。构建会重新生成 `dist/`，检查文章地址、项目引用和水面交互。不要直接编辑或提交 `dist/`。

## 发布

[Cloudflare Workers Builds 的 GitHub 连接](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) 需要在控制台配置一次。只有完成连接并确认首次构建成功后，推送才会自动更新正式站。使用现有的 `idlecloud` Worker。

| 设置 | 值 |
| --- | --- |
| GitHub 仓库 | 仅 `IDLE-Cloud/IDLE-Cloud.github.io` |
| Production branch | `master` |
| Root directory | `_idle` |
| Build command | `npm run build`，保留自动安装依赖 |
| Deploy command | `npx --yes wrangler@4.177.0 deploy` |
| Build watch paths | Include `_idle/*`，按仓库根目录匹配 |
| Preview branches | 关闭 |
| 绑定 | `idlecloud.me`，对应 `wrangler.jsonc` |

连接后可直接在 GitHub 网页编辑指定文件，提交到 `master` 或将分支合并到 `master`。本地写作时从网站仓库根目录执行以下命令。将示例文件名换成实际文件名。

```sh
git add -- _idle/content/posts/2026-12-29-example.md
git diff --cached
git commit -m "Publish article"
git push origin master
```

在 Worker 的 Builds 中核对提交号和部署状态。检查正式网址、受影响的文章链接以及原水面交互。若构建失败，修复日志中的错误再推送。若内容已上线但需要撤回，回退对应提交并重新构建。已提交到公共仓库的内容即使撤下页面，也可能留在 Git 历史里。

官网文档涵盖[构建配置](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)和[构建路径](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/)。

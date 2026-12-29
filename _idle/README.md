# Idle

山水主页 [idlecloud.me](https://idlecloud.me/) 的源码和公开内容在这个目录。仓库根目录仍由学术主页使用。GitHub Actions 只向 Cloudflare 上传 `_idle/dist/` 里的成品。旧版 `idle/index.html` 保留作 GitHub Pages 的独立备份。

## 写作与维护

| 你想更新什么 | 修改哪个文件 | 页面如何呈现 |
| --- | --- | --- |
| 一篇文章 | `content/posts/YYYY-MM-DD-slug.md` | 左岸最近四篇各有一处水纹。正文底部可进入全部文章。 |
| 关于我 | `content/about.md` | 左上角的人像在当前山水里展开介绍和联系方式。清空时入口也会隐藏。 |
| 论文 | `content/papers.json` | 在介绍中原地展开，只有点论文原文或代码才会另开标签。同名研究项目也能点项目名直接展开论文。 |
| 研究项目 | `content/projects.json` | 右岸四个项目按 `updated` 从新到旧排列。保留四项精选，完整项目见 GitHub。 |
| 交互和样式 | `src/` | 修改绘制和手势逻辑后用下方命令验证。 |

文章和介绍都以一行 `# 标题` 开头，空一行再写 Markdown 正文。支持段落、列表、链接、引用、代码块和表格。原生 HTML 按文本显示。链接使用完整网址或从站点根目录起算的路径。构建只生成页面，未配置本地图片目录。

文件名用实际发布日期和简短的英文标识。譬如 `2026-12-29-example.md` 对应 `/blog/example/`。标题和日期都能修改。保留 `example` 这一段就能保留原链接。标识限小写字母、数字和中划线，不能重复。第一篇发布后生成 `/blog/`。个人介绍链接为 [idlecloud.me/about/](https://idlecloud.me/about/)。所有内容在同一份 `index.html` 里切换，构建生成的 `_redirects` 让每个地址独立可分享。关闭正文回到阅读前的位置。文章随主页一起加载，图片等大型资源请使用外部链接。

文章如果也和某个项目有关，在该项目的 JSON 对象里增加 `"post": "example"` 即可。展开项目后，点项目名可读原文，斜箭头仍指向仓库。没有关联文章就省略 `post`。标题、日期和正文始终只维护一份。

仓库公开，提交记录也公开。草稿、未公开工作和私人资料放在仓库外。日期只控制排序，未来日期也会随提交立即公开。`drafts/` 和以下划线起名的文章文件已在本目录忽略，不要强制提交。

## 本地检查

在网站仓库的 `_idle/` 下运行。Node 版本见 `.node-version`。预览使用仓库锁定版本的 Wrangler 在本地运行，支持直接打开介绍和文章地址。

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

访问 [本地预览](http://127.0.0.1:8000/)。预览期间修改文件后，在另一个终端运行 `npm run build` 并刷新。构建会重新生成 `dist/`，检查文章地址、项目引用和水面交互。不要直接编辑或提交 `dist/`。

## 发布

在 GitHub 网页编辑源文件，提交到 `master` 或将分支合并到 `master`。[Deploy idlecloud.me](https://github.com/IDLE-Cloud/IDLE-Cloud.github.io/actions/workflows/idlecloud.yml) 会在 `_idle/` 或[发布流程](../.github/workflows/idlecloud.yml)本身有变动时运行。只有学术主页改动时，Idle 不会重新发布。

本地写作时从网站仓库根目录执行以下命令，将示例文件名换成实际文件名。

```sh
git add -- _idle/content/posts/2026-12-29-example.md
git diff --cached
git commit -m "Publish article"
git push origin master
```

在上面的 Actions 页面找到对应提交。发布流程依次安装锁定的依赖、构建页面、检查内容和交互、部署到现有的 `idlecloud` Worker，最后逐字节比对 [idlecloud.me](https://idlecloud.me/) 返回的首页与构建结果。更新文章时再打开文章链接核对正文。

构建或测试失败时不会执行上传。若最后的线上比对失败，新版本可能已部署，先检查域名和 Worker 的版本记录。需要撤回时，在工作区干净的情况下用 `git revert <提交号>` 撤销改动并推送到 `master`。已提交到公共仓库的内容即使撤下页面，也可能留在 Git 历史里。

### 部署设置

GitHub 的 `idlecloud` 环境仅允许 `master` 分支部署。`CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN` 是该环境的密钥，只在发布步骤使用。轮换令牌时，选择现有 Worker 的 Individual Workers Editor 权限即可。域名绑定由 Cloudflare 控制台管理，工作流不管理 DNS 和路由。无需另开 Workers Builds。

可查阅 [Cloudflare 单个 Worker 的权限说明](https://developers.cloudflare.com/workers/authorization/workers/)和 [GitHub 部署环境说明](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)。

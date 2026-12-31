# Idle

这里维护 [idlecloud.me](https://idlecloud.me/) 的源码和公开内容。GitHub Actions 只把 `_idle/dist/` 上传到 Cloudflare。旧学术站留档在仓库里，GitHub Pages 只负责旧地址跳转。

## 阅读与分享

从水面画出一笔，轻点水痕或远山。点署名可以读介绍，横向拖动能看到作品，点作者名可以回到介绍。轻点天空进入或退出发呆，也可以用空格键。发呆时划水只留下短暂水痕。

右岸水纹展示精选项目。点项目名看山景，斜箭头直接打开仓库。点击山景中的日期可以读[项目目录](https://idlecloud.me/projects/)。分享项目可以直接复制地址，例如 [CoEvol-NO](https://idlecloud.me/projects/coevol-no/)。从外部链接到达时直接看到内容，从水面进入时会保留自己画的那一笔。

在空白天空上滚动或上下拖动，可以沿水面从烟雨来到[桥东](https://idlecloud.me/?bank=spring)，再到[晚晴](https://idlecloud.me/?bank=dusk)，最后回到原来的水面。反方向可以折返。按住女子手中的柳枝再松开，柳枝会荡回去。点桥面读项目，点倒影看关联资料，点落日按时间查看项目。场景共用同一道水痕，阅读时景物中的笔画过渡到正文。

## 写作与维护

| 内容 | 在哪里维护 | 展示方式 |
| --- | --- | --- |
| 文章 | `content/posts/YYYY-MM-DD-slug.md` | 左岸最多四篇近作，文末通往归档。第一篇发布后才生成 `/blog/`。 |
| 个人介绍 | `content/about.md` | 见 [个人介绍](https://idlecloud.me/about/)。标题下单独一行的斜体英文名会在山景中与论文作者名衔接。 |
| 论文 | `content/papers.json` | 在介绍中展开题名、作者和原文，按实际情况提供 `code`。 |
| 项目 | `content/projects.json` | 每个项目都有 `/projects/标识/`。只显示已有的资料。 |
| 山水与交互 | `src/` | 所有地址共用一个场景，阅读无需重建水面。 |

### 发布一篇文章

以一行 `# 标题` 开头，空一行再写正文。支持常用 Markdown 格式，原生 HTML 按文本显示。图片使用已有的公开链接。文件名中的日期控制排序，标识只用小写字母、数字和中划线。譬如 `2026-12-29-example.md` 会生成 `/blog/example/`。保留 `example` 就能改日期或标题而保持原链接。

直接在正文写 `[CoEvol-NO](/projects/coevol-no/)`，构建时会把这篇文章关联到该项目。也可以在项目的 JSON 对象里列出 `"posts": ["example"]`，兼容原有单篇的 `"post": "example"`。两种方式可以同时用，重复的引用会合并。一篇文章可以关联多个项目。正文里用 `/blog/标识/` 引用旧文，旧文末尾也会出现引用它的新文章。

### 维护项目

- `name` 是 IDLE-Cloud 下的仓库名，`purpose` 是简短用途，`updated` 用 `YYYY-MM-DD`。可提供 `tag` 和 `created`。地址默认从仓库名生成。改名时可指定原来的 `slug`，以保留旧地址和文中引用。
- 水面最多展示四项。`"featured": true` 优先展示，`false` 只保留在目录中。没有指定时按更新时间补足位置。目录包含全部项目。
- 同名论文自动关联。用 `"papers": ["CoEvol-NO"]` 可以显式关联，用空数组可以取消。项目侧面只取有关的论文和近作，完整关联保留在目录和正文中。没有关联内容时仍能转动山景。
- 首页包含个人介绍和内容索引。文章正文与目录在打开时按需加载，产物由构建生成在 `dist/read/`。修改正文会自动更新文件地址。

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

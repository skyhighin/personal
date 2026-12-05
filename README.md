# 南风的个人主页

这是一个四页静态网站，使用原生 HTML、CSS 和 JavaScript，无需安装项目依赖或执行构建。`index.html` 是首页入口。

## 本地预览

在包含 `index.html` 的目录中打开终端，运行以下命令：

```powershell
python tools/preview.py
```

macOS 或 Linux 如果安装的是 `python3`，把命令开头的 `python` 换成 `python3`。保持终端开着，在浏览器打开 [本地首页](http://127.0.0.1:8000/)，看完按 `Ctrl+C` 停止服务。预览服务使用 Python 标准库，支持 MP3 字节区间请求，可测试进度条跳转、足迹地图和切页连续播放。已有预览占用 8000 时，先停止原服务再运行上面的命令。

试调文字悬停放大时，打开 [带调节条的学习页](http://127.0.0.1:8000/learning.html?hover-preview=1)。调节结果在当前浏览器会话中用于预览，选定后可以在样式中写入最终值。

## 在哪里改内容

| 内容 | 文件或目录 |
| --- | --- |
| 首页近况、入口、其他三页正文 | `index.html`、`about.html`、`learning.html`、`travel.html` |
| 全站样式、导航和窄屏布局 | `style.css`；首页布局和共用壁纸动画还涉及 `home.css` |
| 背景、角色、花瓣 | `hero-carousel.js` 管理四页共用的轮播，`home.js` 管理首页角色，`petal-motion.js` 管理花瓣。图片在 `assets/backgrounds/` 和 `assets/characters/` |
| 音乐播放器 | `music-playlist.js` 维护曲目，`music-queue.js` 负责切歌、随机历史和循环，`music-player.js` 负责界面和音频。每首歌的 MP3 和可选的 `cover.jpg` 放在 `assets/music/<歌曲名>/` |
| 歌单点播 | 「关于我」页面歌单里可点播的条目写在 `about.html`：歌名加 `data-song="曲库里的准确歌名"`，歌手或曲风加 `data-artist="歌手名"`（多个名字用顿号分隔，例如 R&B）。点击逻辑在 `music-links.js` |
| 新增曲目 | 用 `ncm2mp3.py` 把网易云 `.ncm` 转成 mp3，放进 `assets/music/<歌名>/`，再按既有格式加进 `music-playlist.js`。脚本在桌面「建立主页」目录，不随站点发布 |
| 足迹地图、相册、批注 | `travel.js`、`photo-data.js`、`assets/maps/`、`assets/photos/`；照片按数据文件中的顺序展示 |
| 学习页图表和阅读进度 | `learning.html`、`learning-chart.js`、`reading-progress.js` |
| 本地字体 | `fonts.css`、`assets/fonts/`；新增字形需要更新分片时使用 `tools/update-fonts.py` |

`site-navigation.js` 负责同一个标签页中的站内导航。它保留播放器、导航和花瓣节点，只替换页面的 `data-page-content` 区块。页面脚本通过 `data-page-script` 声明，离页时用 AbortSignal 清理对应监听和任务。修改涉及全站的脚本或样式后，四页的引用版本需保持一致。

## 本地回归检查

安装 Node.js 20 或更新版本后，在网站目录运行下面这条命令。检查覆盖随机首曲、切歌和循环、进度条定位，以及音乐和相册的资源路径。

```powershell
node --test tools/check-site.cjs
```

## 换目录或电脑继续做

复制**整个当前网站目录**，包括四个 HTML 文件、脚本、样式和 `assets/`，在新位置用同一条命令预览。文件引用使用相对路径。若通过 Git 迁移，先确认本地改动和新增资源已经进入你要带走的提交。保留 `.git/` 可以一起带走本地历史。

部署到静态托管时，把包含 `index.html` 的目录设为发布目录。继续开发时可先阅读 [项目现状](PROJECT_STATUS.md) 和 [工作约定](AGENTS.md)，了解已完成的改动和待确认事项。

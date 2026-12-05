# 项目说明与工作约定

- 主页相关的本地资料、清单和试听文件集中归档在 `C:\Users\Nanfeng\Desktop\建立主页`。其中的 `ncm2mp3.py` 用来把网易云 `.ncm` 转成 mp3，属于本地工具，不随站点发布。
- 改完四页共用的脚本或样式后，**必须同步升四页的 `?v=` 版本号**，否则浏览器会继续用缓存。版本号按 `YYYYMMDD-短描述` 命名。
- 给「关于我」歌单新增可点条目：歌名加 `data-song="曲库里的准确歌名"`，歌手或曲风加 `data-artist="歌手名"`（多个名字用顿号分隔）。歌名和歌手是同一个响应单位，标记加在整条 `.hover-group` 上。点击逻辑在 `music-links.js`，曲库查询接口是 `window.personalHomeMusic`。
- 内容面板用「液态玻璃」做法：靠斜向渐变、内描边高光和投影做出玻璃感，**不要用 `backdrop-filter`** —— 会随页面滚动重采样，导致固定顶栏在滚动时闪烁。顶栏、音乐面板、对话框背景这些固定层不受影响，仍可使用模糊。
- 这是无需构建步骤的静态个人网站。入口为 `index.html`，其余页面为 `about.html`、`learning.html`、`travel.html`。共用样式在 `style.css`，背景动效样式在 `home.css`，四页轮播在 `hero-carousel.js`，首页角色交互在 `home.js`。
- `theme.js` 管理全站深浅色：首次跟随系统，手动选择仅保留在当前浏览器会话，不跨会话长期保存。
- `music-player.js` 管理四页共用的导航栏播放器，支持 300 毫秒淡入淡出、上/下首、进度定位、音量和三种播放模式。曲目在 `music-playlist.js`，选曲规则在 `music-queue.js`。音频按歌曲分文件夹存放，`assets/music/<歌曲名>/` 内含 MP3 和 cover.jpg，无封面时使用音乐图标。音量和播放模式用 sessionStorage 持久化。
- `site-navigation.js` 在 HTTP 预览和部署站点中接管四页的同标签页导航，保留导航、音频和花瓣节点，只替换带 `data-page-content` 的内容。各页用 `data-page-script` 声明页面脚本，初始化函数接收 AbortSignal，离页时清理计时器、全局监听器和异步请求。四个 HTML 仍可直接访问，测试连续播放时使用本地 HTTP 服务。
- 足迹照片和文案维护在 `photo-data.js`，`travel.js` 负责地图、相册和大图交互。照片对象的 `note` 是照片批注；普通城市的 `quote` 是城市批注；有分区的城市在每个 `section` 中填写 `quote`。空字符串或“无”不显示。照片在数据文件中的顺序就是展示顺序，不要擅自按文件名重新排序或改编号。
- `travel.js` 通过 `fetch` 读取 `assets/maps/china-map.svg`；检查足迹页时应使用本地 HTTP 服务，直接以 `file://` 打开可能受浏览器限制。
- 保留用户现有的内容、照片、顺序和未提交改动；仅修改当前任务涉及的文件。重要设计变更应兼顾宽窄屏、深浅色与可访问性。
- 用户要求不使用 computer use；需要视觉判断时请用户在浏览器中手动确认，除非用户后来明确改变这一要求。
- 完成重要阶段后同步更新 `PROJECT_STATUS.md`，区分“已完成”“已确定”“未确定”，不要把讨论方案写成已实施。

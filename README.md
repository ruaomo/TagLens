# TagLens 3.2

[打开在线版](https://taglens-anime.densetulip128.chatgpt.site)

在浏览器中识别动漫图片、按漫画分格提取标签，并为 NovelAI 整理单行提示词。支持涂描选区、画师匹配、融合权重和试画对照。

## 本机运行

使用 Node.js 22.13 或更高版本和 npm。在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

按终端提示打开本地网址。首次启动会从 model-source 重建 EVA02 分片。浏览器首次识别需加载约 218 MB，画师索引另需约 37 MB。模型在本机运行，开启联网复核后会直接从 Danbooru 查询标签和公开样图。

## 测试和构建

```sh
node scripts/pack-eva.mjs
node --test tests/*.test.mjs
node scripts/artist-index/benchmark.mjs
npm run build
```

## 数据与许可

采用 [WD EVA02 Large Tagger v3](https://huggingface.co/SmilingWolf/wd-eva02-large-tagger-v3) 的量化压缩版。模型识别图像标签，画师串另由作品统计和样图特征生成。匹配结果不能证明作者身份，也不保证生成效果。第三方来源和许可见 [public/licenses](public/licenses/)。

此仓库不含线上站点的项目标识或部署凭据。推送代码不会自动更新线上站点。

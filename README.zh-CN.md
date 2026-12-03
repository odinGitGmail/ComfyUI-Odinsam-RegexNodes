<div align="center">
  <h1>OdinSam Regex（正则表达式）</h1>
  <p>
    <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg"></a>
    <a href="pyproject.toml"><img alt="Version" src="https://img.shields.io/badge/version-0.1.0-blue.svg"></a>
    <a href="https://github.com/comfyanonymous/ComfyUI"><img alt="ComfyUI" src="https://img.shields.io/badge/ComfyUI-Custom%20Node-00b894.svg"></a>
    <a href="https://www.python.org/"><img alt="Python" src="https://img.shields.io/badge/Python-%3E%3D3.9-3776AB.svg"></a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <a href="README.zh-CN.md">中文</a>
  </p>
  <p>
    一个 ComfyUI 节点完成正则的<b>匹配</b>、<b>提取</b>、<b>替换</b>。
    模式在节点最上方，默认是提取。输出口跟着模式变。
  </p>
  <p>
    <b>节点：</b> <code>OdinSamRegex</code> /
    正则表达式 (OdinSam)<br>
    <b>分类：</b> <code>OdinSam/Regex</code>
  </p>
  <p>
    <img src="docs/images/node.png" alt="正则表达式节点，默认提取" width="420">
  </p>
</div>

## 模式

| 模式 | 界面上多出来的输入 | 输出口 |
|------|--------------------|--------|
| 匹配 | 无 | 两个布尔口：**真**、**假**。命中时真为 true、假为 false；未命中时相反 |
| 提取 | 无 | 字符串列表。每一次整段匹配各占一项，下游按项各跑一次。这是默认 |
| 替换 | 替换内容、替换次数 | 字符串。替换后的整段文本 |

默认只显示模式、字符串、正则表达式。忽略大小写、多行模式、点号匹配换行在「显示高级输入」里。

只有模式选「替换」时，才多出「替换内容」。用来填写拿什么文本换掉匹配到的内容，支持 `\1` 这类分组回引。替换次数也只在这时出现，`0` 表示全部替换。

提取不做「第一个匹配项 / 所有匹配项 / 第一个匹配组 / 所有匹配组」。列表项是整段匹配，括号外的文字也在里面。

```text
文本    id=123 id=456
正则    id=(\d+)
提取    id=123
        id=456
替换    替换内容写成 num=\1、次数为 0 → num=123 num=456
```

非法正则不中断队列：真为 false、假为 true，提取为空列表，替换为空字符串。提取没有命中时列表为空，接在列表口上的下游不会执行。

从匹配切到提取或替换时，接不住新类型的线会被拆掉。提取和替换都是字符串口，已经接到字符串输入上的线会保留；提取会让下游按列表逐项执行。

## 与 OdinSamKit

节点不依赖 KIT 也能运行。替换框的显隐和输出口切换都由本包 `web/regex_node.js` 完成。

| 项 | 谁负责 |
|----|--------|
| 模式、正则表达式、替换内容等中文控件名 | 控件名本身就是中文 |
| 替换内容和替换次数只在「替换」时出现 | 本包前端；DESCRIPTION 里也写了同一条 KIT `visibility` |
| 输出口在真/假、字符串列表、字符串之间切换 | 本包 `web/regex_node.js` |

KIT 的动态输出口只能增减同一类型的口，不能把一个口从布尔改成字符串列表，所以输出口由本包自己切。装上 OdinSamKit 后，其余英文键（如 `string`）会显示成中文标签。

## 安装

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/odinGitGmail/ComfyUI-Odinsam-RegexNodes.git ComfyUI-Odinsam-RegexNodes
```

重启 ComfyUI。菜单：**正则表达式 (OdinSam)**（分类 `OdinSam/Regex`）。

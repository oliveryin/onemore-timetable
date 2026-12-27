#!/usr/bin/env python3
"""部署前把相对 og:image / twitter:image 替换为绝对 URL，并补全空的 og:url。

微信抓取分享卡片时读取的是静态 HTML 源码，相对路径的 og:image 会被判空，
导致分享卡片无配图。本脚本在发布前把所有页面里的相对图片路径转成绝对 URL，
并给空的 og:url 填入当前页面的绝对地址。

用法:
    python3 tools/inject-abs-og.py [站点域名]

站点域名默认 GitHub Pages 地址 https://oliveryin.github.io/onemore-timetable
也可传自定义域名: python3 tools/inject-abs-og.py https://onemore.example.com
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SITE_URL = (sys.argv[1] if len(sys.argv) > 1
            else "https://oliveryin.github.io/onemore-timetable").rstrip("/")

# 需转绝对路径的 meta 属性（正则顺序敏感）
IMG_PATTERN = re.compile(
    r'<meta\s+(?P<attr>property="(?:og:image|twitter:image)"|name="twitter:image")'
    r'\s+content="(?P<val>[^"]*)"\s*/?>'
)


def abs_url(href: str, page_dir: Path) -> str:
    """相对路径 -> 站点绝对 URL；已是绝对/协议相对 URL 则原样返回。

    以「页面所在目录」为基准解析 href 中的 `../`、`./` 层级，
    例如 archive/2026-12-28/ 下的 `../../assets/a.jpg` -> `assets/a.jpg`。
    """
    href = href.strip()
    if not href or href.startswith(("http://", "https://", "//", "data:", "#")):
        return href
    try:
        rel = page_dir.relative_to(ROOT).as_posix()
    except ValueError:
        rel = ""
    # 注意：页面所在目录必须以 "/" 结尾，否则 "2026-12-28" 会与 "../" 粘连成 "2026-12-28.."
    base = rel + "/" if rel else ""
    parts = (base + href).split("/")
    stack = []
    for p in parts:
        if p == "..":
            if stack:
                stack.pop()
        elif p and p != ".":
            stack.append(p)
    return f"{SITE_URL}/" + "/".join(stack)


def process_file(path: Path) -> bool:
    try:
        html = path.read_text(encoding="utf-8")
    except Exception:
        return False
    if "og:image" not in html and "og:url" not in html:
        return False
    changed = False

    def img_repl(m: re.Match) -> str:
        nonlocal changed
        val = m.group("val")
        new = abs_url(val, path.parent)
        if new != val:
            changed = True
        selfclose = m.group(0).rstrip().endswith("/>")
        return f'<meta {m.group("attr")} content="{new}">'

    html = IMG_PATTERN.sub(img_repl, html)

    # og:url 为空时填当前页面绝对地址
    def url_repl(m: re.Match) -> str:
        nonlocal changed
        val = m.group(1)
        if val.strip():
            return m.group(0)
        page = path.relative_to(ROOT).as_posix()
        if page.endswith("index.html"):
            page = page[: -len("index.html")]
        changed = True
        # 原正则只匹配到 content="..." 前的引号，不含结尾 ">，故这里不带 >，保留原有 >。
        return f'<meta property="og:url" content="{SITE_URL}/{page}"'

    html = re.sub(r'<meta\s+property="og:url"\s+content="([^"]*)"', url_repl, html)

    if changed:
        path.write_text(html, encoding="utf-8")
    return changed


def main() -> int:
    count = 0
    for html in sorted(ROOT.rglob("*.html")):
        if ".git" in html.parts:
            continue
        if process_file(html):
            count += 1
    print(f"✓ 已处理 {count} 个页面（写入绝对 og:image / og:url）")
    print(f"  站点域名: {SITE_URL}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

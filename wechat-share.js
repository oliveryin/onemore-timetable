/**
 * OMShare — ONE MORE / 顽魔 微信分享增强模块（纯静态，零依赖）
 *
 * 能力：
 *  1. 运行时补全 Open Graph 标签（把相对 og:image / og:url 转成绝对 URL）
 *  2. 检测微信内置浏览器 / 移动端环境
 *  3. 分享浮层：复制链接、系统分享（navigator.share）、微信内转发引导
 *  4. Canvas 生成分享海报图（品牌 + 课程标题 + 周次 + 二维码）
 *  5. 轻量 Toast 提示
 *
 * 用法：在 </body> 前引入
 *   <script src="wechat-share.js"></script>
 * 可选配置：window.OMShareConfig = { siteName, weekLabel }
 *
 * 说明：微信 JS-SDK 的自定义转发卡片（标题/图片/链接）需要后端用 appsecret
 * 换取 access_token 并签名，纯静态站点无法完成。本模块在无后端的前提下做到：
 *   - 微信内打开时提供「右上角转发」引导，由微信读取 og: 标签自动生成卡片；
 *   - 微信外提供系统级分享（iOS/Android/桌面均可用）。
 * 后续接入后端签名后，可在本文件底部 onReady 回调中补接 wx.config。
 */
(function () {
  "use strict";

  var cfg = Object.assign({
    siteName: "1-MORESPACE 顽魔",
    weekLabel: "",
    posterColor: "#d1261b",
    posterBg: "#f6f6f4",
    posterInk: "#0c0c0c",
    // 页面用 hash 定位内容（如课程总览的 #hyrox）时置 true，分享链接才会保留定位
    includeHash: false
  }, window.OMShareConfig || {});

  /* 分享时使用的链接：默认去掉 hash，保持锚点式页面的可分享性 */
  function shareUrl() {
    return cfg.includeHash ? location.href : location.href.split("#")[0];
  }

  /* ---------- 环境检测 ---------- */
  var UA = navigator.userAgent || "";
  var api = {
    isWeChat: /MicroMessenger/i.test(UA),
    isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(UA),
    canShare: typeof navigator !== "undefined" && !!navigator.share,
    clipboard: !!navigator.clipboard
  };

  /* ---------- OG 标签补全 ----------
   * 目的：微信读取静态 HTML 源码取卡片信息，相对路径的图片 URL 会被判空，
   * 故运行时把 og:image / twitter:image 补成绝对 URL，并给空的 og:url 填当前地址。
   */
  // attr 形如 ["property", "og:image"]；已有同名标签则更新，缺失则新建
  function ensureMeta(attr, value) {
    var sel = 'head meta[' + attr[0] + '="' + attr[1] + '"]';
    var el = document.querySelector(sel);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr[0], attr[1]);
      document.head.appendChild(el);
    }
    if (value != null) el.setAttribute("content", value);
    return el;
  }

  function toAbs(href) {
    if (!href) return "";
    if (/^(https?:)?\/\//i.test(href)) return href;
    try { return new URL(href, location.href).href; } catch (e) { return href; }
  }

  function fillOg() {
    var pairs = [["property", "og:image"], ["name", "twitter:image"]];
    for (var i = 0; i < pairs.length; i++) {
      var el = document.querySelector('head meta[' + pairs[i][0] + '="' + pairs[i][1] + '"]');
      if (el && el.getAttribute("content") && !/^https?:\/\//i.test(el.getAttribute("content"))) {
        el.setAttribute("content", toAbs(el.getAttribute("content")));
      }
    }
    ensureMeta(["property", "og:url"]).setAttribute("content", shareUrl());
    ensureMeta(["property", "og:site_name"]).setAttribute("content", cfg.siteName);
  }

  /* ---------- Toast ---------- */
  function toast(msg, tone) {
    var old = document.querySelector(".om-share-toast");
    if (old) old.parentNode.removeChild(old);
    var t = document.createElement("div");
    t.className = "om-share-toast" + (tone ? " is-" + tone : "");
    t.setAttribute("role", "status");
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("is-on"); });
    setTimeout(function () {
      t.classList.remove("is-on");
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }, 2600);
  }

  /* ---------- 复制链接 ---------- */
  function copyText(text) {
    if (api.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.parentNode.removeChild(ta);
      ok ? resolve() : reject(new Error("copy failed"));
    });
  }

  /* ---------- 二维码 ---------- */
  // 使用公共二维码图片服务渲染；离线或失败时退回纯链接卡片。
  function qrDataUrl(url, size) {
    size = size || 300;
    return "https://api.qrserver.com/v1/create-qr-code/?size=" + size + "x" + size +
      "&data=" + encodeURIComponent(url) + "&color=0c0c0c&bgcolor=f6f6f4";
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error("image load failed")); };
      im.src = src;
    });
  }

  /* ---------- 分享海报 ---------- */
  function buildPoster(title, image) {
    var W = 750, H = 1060, canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = cfg.posterBg;
    ctx.fillRect(0, 0, W, H);

    // 顶部品牌条
    ctx.fillStyle = cfg.posterColor;
    ctx.fillRect(0, 0, W, 132);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 44px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("1-MORESPACE 顽魔", 56, 84);

    // 周次标签
    if (cfg.weekLabel) {
      ctx.fillStyle = "#707070";
      ctx.font = "600 30px -apple-system, 'PingFang SC', sans-serif";
      ctx.fillText(cfg.weekLabel, 56, 200);
    }

    // 标题（自动换行）
    ctx.fillStyle = cfg.posterInk;
    ctx.font = "800 54px -apple-system, 'PingFang SC', sans-serif";
    var words = title, line = "", y = cfg.weekLabel ? 262 : 220, maxW = W - 112;
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, 56, y); line = words[i]; y += 68;
      } else { line = test; }
    }
    if (line) { ctx.fillText(line, 56, y); y += 68; }

    // 分隔线
    y += 26;
    ctx.strokeStyle = "#d9d9d6"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();
    y += 46;

    ctx.fillStyle = "#707070";
    ctx.font = "500 30px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("本周团课安排 · 扫码查看完整周表", 56, y);

    // 二维码 + 引导
    var qy = y + 60, qs = 300;
    return loadImage(qrDataUrl(shareUrl(), qs)).then(function (im) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(56, qy - 12, qs + 24, qs + 24);
      ctx.drawImage(im, 68, qy, qs, qs);

      ctx.fillStyle = cfg.posterInk;
      ctx.font = "700 32px -apple-system, 'PingFang SC', sans-serif";
      ctx.fillText("微信扫码 / 长按识别", 56 + qs + 60, qy + 90);
      ctx.fillStyle = "#707070";
      ctx.font = "500 26px -apple-system, 'PingFang SC', sans-serif";
      var u = shareUrl().replace(/^https?:\/\//, "");
      wrapText(ctx, u, 56 + qs + 60, qy + 140, W - 56 - qs - 120, 34);

      // 底部引导
      ctx.fillStyle = "#707070";
      ctx.font = "500 26px -apple-system, 'PingFang SC', sans-serif";
      ctx.fillText("长按图片可保存海报，分享给好友", 56, H - 56);

      if (image) {
        loadImage(image).then(function (big) {
          // 已在主流程返回 Promise，此处不再叠加
        }).catch(function () { });
      }
      return canvas;
    }, function () {
      // 二维码服务不可用：改用文字链接兜底
      ctx.fillStyle = cfg.posterInk;
      ctx.font = "700 30px -apple-system, 'PingFang SC', sans-serif";
      wrapText(ctx, shareUrl(), 56, qy, W - 112, 42);
      return canvas;
    });
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    var line = "";
    for (var i = 0; i < text.length; i++) {
      var t = line + text[i];
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line, x, y); line = text[i]; y += lh;
      } else { line = t; }
    }
    if (line) ctx.fillText(line, x, y);
  }

  function downloadPoster(title, image) {
    var btn = document.querySelector("[data-om-share-poster]");
    if (btn) { btn.disabled = true; btn.textContent = "生成中…"; }
    return buildPoster(title, image).then(function (canvas) {
      var url = canvas.toDataURL("image/png");
      var a = document.createElement("a");
      a.href = url;
      a.download = "1-MORESPACE-分享海报.png";
      document.body.appendChild(a);
      a.click();
      a.parentNode.removeChild(a);
      toast("海报已保存，长按或保存到相册后分享", "ok");
    }).catch(function () {
      toast("海报生成失败，请重试", "err");
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = "生成分享海报"; }
    });
  }

  /* ---------- 分享浮层 ---------- */
  function mountUI() {
    if (document.querySelector(".om-share")) return;

    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "om-share-fab";
    fab.setAttribute("aria-label", "分享本课表");
    fab.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
      '<path d="M18 8a3 3 0 1 0-2.83-4L9.9 6.16a3 3 0 1 0 0 3.68l5.27 2.16A3 3 0 1 0 18 14l-5.27-2.16a3 3 0 1 0 0-3.68L7.46 10.3A3 3 0 1 0 6 12a3 3 0 0 0 .46.1L11.73 16a3 3 0 1 0 2.83 4l-2.1-2.7a3 3 0 0 0-3.68-.26" ' +
      'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>' +
      '<span class="om-share-fab-label">分享</span>';
    document.body.appendChild(fab);

    var sheet = document.createElement("div");
    sheet.className = "om-share-sheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "分享课表");
    sheet.innerHTML =
      '<div class="om-share-mask"></div>' +
      '<div class="om-share-panel">' +
      '<div class="om-share-head"><strong>分享给朋友</strong>' +
      '<button type="button" class="om-share-close" aria-label="关闭">×</button></div>' +
      '<p class="om-share-hint"></p>' +
      '<div class="om-share-actions">' +
      '<button type="button" class="om-share-btn" data-om-share-copy>复制课表链接</button>' +
      '<button type="button" class="om-share-btn" data-om-share-system>转发给朋友</button>' +
      '<button type="button" class="om-share-btn" data-om-share-poster>生成分享海报</button>' +
      '</div>' +
      '<p class="om-share-foot">海报含二维码，可保存后发到群聊或朋友圈</p>' +
      '</div>';
    document.body.appendChild(sheet);

    var hint = sheet.querySelector(".om-share-hint");
    hint.textContent = api.isWeChat
      ? "微信内建议点右上角「···」→「转发」给好友或朋友圈，卡片会自动带图。"
      : (api.canShare ? "可使用系统分享，直接发到微信。" : "复制链接后可粘贴到微信发送。");

    var sysBtn = sheet.querySelector("[data-om-share-system]");
    sysBtn.textContent = api.isWeChat ? "微信内转发引导" : (api.canShare ? "转发给朋友" : "复制并分享");
    if (api.isWeChat) sysBtn.classList.add("is-wechat");

    function open() { sheet.hidden = false; document.body.classList.add("om-share-open"); }
    function close() { sheet.hidden = true; document.body.classList.remove("om-share-open"); }
    function toggle() { sheet.hidden ? open() : close(); }

    fab.addEventListener("click", toggle);
    sheet.querySelector(".om-share-mask").addEventListener("click", close);
    sheet.querySelector(".om-share-close").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

    var title = document.querySelector('meta[property="og:title"]');
    var img = document.querySelector('meta[property="og:image"]');
    title = title ? title.getAttribute("content") : document.title;
    img = img ? img.getAttribute("content") : "";

    sheet.querySelector("[data-om-share-copy]").addEventListener("click", function () {
      copyText(shareUrl()).then(function () {
        toast("链接已复制，可粘贴到微信", "ok");
      }).catch(function () { toast("复制失败，请手动复制地址栏链接", "err"); });
    });

    sheet.querySelector("[data-om-share-system]").addEventListener("click", function () {
      if (api.isWeChat) {
        // 微信内置浏览器：无后端 JS-SDK 时，引导用户走右上角原生转发
        toast("微信内请点击右上角「···」选择「转发」");
        return;
      }
      if (api.canShare) {
        navigator.share({ title: title, text: title, url: shareUrl() })
          .then(function () { toast("已调起分享", "ok"); })
          .catch(function () { });
      } else {
        copyText(shareUrl()).then(function () {
          toast("链接已复制，去微信粘贴即可", "ok");
        }).catch(function () { toast("复制失败，请手动复制链接", "err"); });
      }
    });

    sheet.querySelector("[data-om-share-poster]").addEventListener("click", function () {
      downloadPoster(title, img);
    });

    // 供其他脚本调用
    window.OMShare = { open: open, close: close, toggle: toggle, config: cfg,
      copyText: copyText, toast: toast, env: api };
  }

  /* ---------- 初始化 ---------- */
  function init() {
    fillOg();
    mountUI();
    if (typeof cfg.onReady === "function") { try { cfg.onReady(); } catch (e) { } }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

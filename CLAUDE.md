# CLAUDE.md — Dragon Glow

Hướng dẫn cho Claude khi làm việc trong dự án này. Đọc kỹ trước khi sửa code.

---

## A. Bối cảnh dự án

**Dragon Glow** là một WordPress **classic theme** + WooCommerce cho thương hiệu mỹ phẩm cao cấp, theo design system **"Luminous Ethereal"** (glassmorphism, bảng màu ethereal, cảm giác sang trọng).

### Project Type Classification

- **WordPress Project Kind**: `wp-site` (full site repo) + `wp-theme` (classic theme)
- **NOT** a block theme (no `theme.json`, no `templates/*.html`)
- **NOT** a plugin development project
- Theme location: `wp-content/themes/dragon-glow/`

### Stack & Constraints

- **WordPress**: 6.4+
- **PHP**: 8.0+
- **WooCommerce**: 9.0+
- **Frontend**: PHP templates thuần + vanilla JavaScript (ES modules qua CDN)
- **Styling**: BEM CSS + Tailwind utility classes (qua CDN, không có build step)
- **CDN Resources**: Tailwind CSS, Motion (motion.dev), Google Fonts (Playfair Display, Plus Jakarta Sans), Material Symbols

### Hard Constraints — ĐỌC KỸ

- 🚫 **KHÔNG React/Vue/Svelte.** Đây là PHP templates + vanilla JS.
- 🚫 **KHÔNG build step trong theme.** Theme phải chạy trên shared hosting (AwardSpace, PHP 8.x).
- 🚫 **KHÔNG npm runtime dependencies trong theme.** Mọi thư viện nạp qua CDN.
- 🚫 **KHÔNG chạy kiểm chứng trên host thật.** Mọi Playwright/harness chạy trên localhost — xem **§F.0**: harness trỏ host thật đã làm InfinityFree suspend `dragonglow.freehosting.dev` (2026-12-16).
- ✅ **Dev tooling** (`package.json` ở gốc repo): chỉ cho playwright (verify) + sharp (optimize ảnh), **không phải dependency của theme**.

### Animation Stack

- **Motion vanilla API** (`import { animate, inView, scroll } from "motion"`)
- **KHÔNG dùng** `motion/react`, `<motion.div>`, `whileHover`, `useScroll`
- Khi cần animation: dùng skill **`.claude/skills/motion-animations/SKILL.md`**

---

## B. Skill Compatibility Matrix

### ✅ Compatible Skills (an toàn để invoke)

| Skill | Use Case | Notes |
|-------|----------|-------|
| `.claude/skills/motion-animations/` | Animation hiệu ứng | Đã aligned với vanilla JS |
| `.claude/skills/design/` (Logo/CIP/Icon/Banner) | Tạo static assets | Python scripts + Gemini AI |
| `.claude/skills/brand/` | Brand voice, messaging | Conceptual guidance |
| `.claude/skills/design-system/` | Design tokens | Adapt vào CSS variables |
| `.cursor/skills/wordpress-router/` | Triage project type | Luôn chạy đầu tiên |
| `.cursor/skills/wp-performance/` | Performance audit | Backend-only agent |
| `.cursor/skills/wp-wpcli-and-ops/` | WP-CLI operations | Maintenance tasks |
| `.cursor/skills/wp-rest-api/` | Custom REST endpoints | Nếu cần API riêng |
| `.cursor/skills/wp-phpstan/` | Static analysis | Code quality |
| `.cursor/skills/graphify/` | Knowledge graph của theme (query/path/explain) | Đọc graph trước khi grep; xem §C.1 |
| `.cursor/skills/{brainstorming,writing-plans,executing-plans,…}` | Process skills của **superpowers** (15 skill) | Đã adapt cho repo không có test suite; xem §C.2 |

### ❌ Incompatible Skills (KHÔNG invoke cho Dragon Glow)

| Skill | Lý do |
|-------|-------|
| `.claude/skills/ui-styling/` | Requires React + shadcn/ui + build step |
| `.claude/skills/ui-ux-pro-max/` | React/Next/Vue/Svelte stack |
| `.claude/skills/slides/` | Tạo HTML presentations (OK nếu không dùng React components) |
| `.cursor/skills/wp-block-themes/` | Dragon Glow là classic theme, không phải block theme |
| `.cursor/skills/wp-block-development/` | Không develop custom Gutenberg blocks |
| `.cursor/skills/wp-interactivity-api/` | Không dùng @wordpress/interactivity |

### ⚠️ Partial Compatibility (dùng có điều kiện)

| Skill | Điều kiện | Notes |
|-------|-----------|-------|
| `.cursor/skills/wp-plugin-development/` | Chỉ khi cần tạo companion plugin | Theme hiện tại không có plugin đi kèm |
| `.claude/skills/design/` (Slides) | Chỉ tạo static HTML | KHÔNG dùng React components |

---

## C. Workflow — Luôn bắt đầu với triage

Trước khi sửa code, **luôn chạy triage** để xác nhận project structure:

```bash
node .cursor/skills/wp-project-triage/scripts/detect_wp_project.mjs
```

Expected output:
```json
{
  "project": {
    "kind": ["wp-site", "wp-theme"]
  },
  "signals": {
    "wp-content": true,
    "theme-classic": true,
    "theme-block": false
  }
}
```

Nếu output khác → báo ngay, đừng assume.

### C.0 Bước 0 — bật local trước khi làm bất cứ gì

Không có local đang chạy thì không có cách nào kiểm chứng thay đổi mà không đụng host thật. Bật local ngay từ đầu phiên:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\local-wp-setup.ps1 -WooCommerce on
node tmp-resp/lib/smoke.cjs     # phải PASS 10/10 trang, 0 request ra ngoài
```

Script idempotent: tự start Apache + MySQL, tự tạo junction theme (repo ↔ XAMPP) nếu thiếu, tự bật/tắt WooCommerce. Chạy lại bao nhiêu lần cũng an toàn. Chi tiết + lý do ở **§F.0**.

---

## C.1 Graphify — knowledge graph của theme

Skill: `.cursor/skills/graphify/` (bản mirror của `.agents/skills/graphify/`, cài bằng `graphify install --project --platform agents`).

**Output:** `graphify-out/graph.json` (raw graph), `graphify-out/GRAPH_REPORT.md` (god nodes, communities, surprising connections), `graphify-out/graph.html` (visual, mở bằng browser). `graphify-out/` đã nằm trong `.gitignore` — **không commit**, rebuild khi cần.

**Khi nào dùng:** câu hỏi về kiến trúc / "hàm này được gọi ở đâu" / "X nối với Y thế nào" / file nào thuộc concern nào. Grep chỉ thấy chuỗi ký tự; graph thấy quan hệ `calls` / `imports` / `contains` xuyên file.

```bash
graphify query "<câu hỏi>"        # subgraph quanh các node khớp keyword (BFS, mặc định)
graphify query "<câu hỏi>" --dfs --budget 1500
graphify path "A" "B"             # đường đi ngắn nhất; --undirected khi 2 chiều
graphify explain "dg_has_active_selection"
graphify god-nodes --top 20       # các hub kiến trúc
```

**Khi nào KHÔNG dùng:** tra một định nghĩa cụ thể ("hàm này ở file nào") → grep/Read nhanh hơn và miễn phí; hoặc khi `graphify-out/graph.json` chưa tồn tại.

**Rebuild sau khi sửa code (AST-only, không tốn token LLM):**

```bash
graphify update .        # incremental, chỉ file đổi
```

Rebuild toàn bộ (khi graph lệch nhiều hoặc đổi `.graphifyignore`):

```bash
graphify extract . --code-only        # AST PHP/JS, bỏ qua docs/images
graphify cluster-only . --no-label    # sinh lại report + html, giữ label đã curate
```

**Phạm vi corpus:** `.graphifyignore` ở gốc repo loại `.claude/`, `.cursor/`, `.agents/`, `node_modules/`, `graphify-out/`, `test-results/`, `scripts/`, `stitch_dragon_glow_*/`, `CLAUDE.md`, `package.json`. Chỉ code theme được index. CSS **không** được parse (graphify hỗ trợ ~40 ngôn ngữ lập trình, không có CSS) → câu hỏi về style vẫn phải grep.

**Community labels:** `cluster-only --no-label` giữ placeholder "Community N". Tên đã curate nằm ở `scripts/graphify/curated-labels.json`, khoá theo **anchor node id** (không theo cid, vì cid đổi mỗi lần re-cluster). Quy trình sau khi rebuild:

```powershell
graphify cluster-only . --no-label
# dùng python của venv uv graphify (python hệ thống thiếu module `graphify`)
& "$env:APPDATA\uv\tools\graphifyy\Scripts\python.exe" scripts/graphify/apply-labels.py
graphify cluster-only . --no-label          # report + html lấy tên mới
```

**Giới hạn đã biết:** PHP template thuần (không khai báo hàm/class) yield 0 symbol — graphify bỏ qua các file như `404.php`, `footer.php`. Graph chỉ phản ánh `inc/` + `assets/js/` + `template-parts/*/data-*.php`.

**Số liệu:** không hard-code trong file này. Hook `sessionStart` đọc trực tiếp `graphify-out/graph.json` và in dòng "Graph status" (nodes / edges / communities + commit + fresh/stale) mỗi phiên; số liệu chi tiết nằm trong `graphify-out/GRAPH_REPORT.md` §Summary. God node lớn nhất hiện là `dg_is_woocommerce_active()` — mọi nhánh WooCommerce đều đi qua guard này.

---

## C.1b Chrome DevTools MCP — điều khiển browser thật

**Nguồn:** https://github.com/ChromeDevTools/chrome-devtools-mcp — release `1.12.0`. Là **MCP server** (stdio, chạy qua `npx`), **không phải thư viện**, không phải dependency của theme.

**Không có hook báo cáo.** Script `chrome-devtools-mcp-session-start.ps1` và cache của nó **đã bị xoá** — không có gì inject vào context mỗi phiên, không có sentinel. Muốn biết server có sống không thì gọi thử một tool (vd `list_pages`); trả kết quả = sống, lỗi = server chưa start.

**Vị trí:**

| Thứ | Đường dẫn | Commit? |
|---|---|---|
| MCP config | `.cursor/mcp.json` | ✅ có |
| Script tải lại | `scripts/setup-chrome-devtools-mcp.ps1` | ✅ có |
| Source tham khảo (docs + skills) | `vendor/chrome-devtools-mcp/` | ❌ gitignore |

**Cài lại / bump:** chạy `powershell -ExecutionPolicy Bypass -File scripts/setup-chrome-devtools-mcp.ps1`. Script đọc version từ `.cursor/mcp.json` rồi fetch tag `chrome-devtools-mcp-v<version>`, nên docs luôn khớp server. Đổi version thì sửa `args` trong `mcp.json` rồi chạy lại.
**⚠️ Windows: phải bọc `cmd /c`.** Cursor spawn MCP stdio **không qua shell**; `npx` trên Windows là `.cmd` shim mà Node ≥20 từ chối spawn (CVE-2024-27980), còn `npx` trần không phải file thực thi. Kết quả: server hiện trong danh sách nhưng kẹt `disconnected` vĩnh viễn, **không lỗi nào trong UI**. Đúng dạng:

```json
{ "command": "cmd", "args": ["/c", "npx", "-y", "chrome-devtools-mcp@1.12.0"] }
```

**Tools:** mặc định **32**. `.cursor/mcp.json` bật 6 flag (`memoryDebugging`, `categoryExtensions`, `categoryExperimentalThirdParty`, `categoryExperimentalWebmcp`, `categoryPwa`, `experimentalVision`) → **59**, tức toàn bộ tool của npm `1.12.0`. Nhánh `main` tài liệu hoá **61** (`set_logpoints`, `configure_webauthn`) nhưng npm chưa ship — `--categoryWebauthn=true` bị **bỏ qua âm thầm**, nên luôn đối chiếu `npm view chrome-devtools-mcp dist-tags` thay vì tin con số trong docs. Đọc `docs/configuration.md` trước khi thêm flag, `docs/tool-reference.md` trước khi gọi tool lạ. `--slim` rút còn 3 tool.

**Ranh giới:** chỉ soi browser. Không miễn trừ ràng buộc nào ở §A — dùng để verify render/responsive/console/network, đúng tinh thần §F.

---

## C.2 Superpowers — process skills

**Nguồn:** https://github.com/obra/superpowers — release `v7.0.1` (commit `2ce8aa1`), MIT license. Cài thủ công (copy) vào `.cursor/skills/`, mirror sang `.claude/skills/` + `.agents/skills/` — cùng pattern với `graphify`.

**Bootstrap (2 lớp):**

1. `.cursor/hooks.json` → hook `sessionStart` chạy `.cursor/hooks/superpowers-session-start.ps1`, inject vào system context mỗi conversation mới: (a) nội dung bootstrap superpowers, (b) **catalog động 34 skill** quét từ `.cursor/skills/*/SKILL.md` frontmatter, (c) **con trỏ knowledge graph** từ `graphify-out/graph.json` kèm số nodes/edges/communities + cảnh báo stale, (d) **drift detector** đối chiếu claim trong CLAUDE.md/rules với thực tế repo — chỉ in khi lệch. Hook fail-open, ~0.9s.
2. `.cursor/rules/superpowers.mdc` (always-on) — bản đầy đủ, có tác dụng cả trong session đang chạy.

⚠️ Hook **không** chép lại `CLAUDE.md` hay rules: Cursor đã tự nạp sẵn (~14.300 tokens/phiên). Inject lại là nhân đôi vô ích.

Hook chỉ chạy khi **tạo conversation mới**. Sửa hook xong phải mở chat mới mới thấy tác dụng.

### 15 skills đã cài

| Nhóm | Skill | Khi nào dùng |
|------|-------|--------------|
| Collaboration | `brainstorming` | Trước mọi creative work: tính năng, component, sửa behavior, plan mới |
| | `writing-plans` | Có spec/yêu cầu multi-step, trước khi chạm code |
| | `executing-plans` | Thực thi plan inline trong session hiện tại (1 context + 1 review cuối) |
| | `subagent-driven-development` | Thực thi plan bằng subagent mỗi task + review 2 tầng mỗi task |
| | `dispatching-parallel-agents` | 2+ task độc lập, không shared state |
| | `using-git-worktrees` | Cần workspace tách biệt khỏi nhánh hiện tại |
| | `finishing-a-development-branch` | Xong việc, cần quyết merge/PR/giữ nhánh |
| Review | `requesting-code-review` | Xong task/feature lớn, trước merge |
| | `receiving-code-review` | Nhận feedback review — verify trước khi implement |
| Debug | `systematic-debugging` | Mọi bug, test fail, hành vi lạ — tìm root cause trước khi sửa |
| | `verification-before-completion` | Chuẩn bị claim "xong/fixed/passing" |
| Testing | `test-driven-development` | Implement feature/bugfix, trước khi viết code |
| Meta | `using-superpowers` | Điểm vào của hệ thống skill |
| | `writing-skills` | Tạo/sửa skill mới |
| | `diagnosing-superpowers` | Session đi sai — truy nguyên bằng transcript |

### Adaptation cho Dragon Glow — QUAN TRỌNG

Superpowers giả định repo có test suite. **Repo này không có** (`package.json` chỉ có playwright + sharp; không jest/vitest/phpunit, không `npm test`).

| Superpowers nói | Áp dụng ở đây |
|---|---|
| `npm test`, RED→GREEN tự động | `php -l` cho cú pháp + Playwright cho render/responsive + bật/tắt WooCommerce. Xác nhận hành vi sai trước, đúng sau = RED→GREEN |
| Chạy plan → worktree mới | Làm trực tiếp trên nhánh hiện tại trừ khi được đồng ý tạo worktree |
| Script bash (`sdd-workspace`, `task-brief`, `review-package`, `start-server.sh`) | Chạy qua Git Bash: `bash .cursor/skills/<skill>/scripts/<tên>` |
| Dispatch subagent mặc định | Chỉ dùng subagent khi user yêu cầu rõ |
| `docs/superpowers/specs/` và `docs/superpowers/plans/` | Giữ nguyên path này khi có design doc/plan |

**Ràng buộc dự án luôn thắng skill:** không React, không build step, PHP template thuần + vanilla JS, token-first CSS, BEM `dg-`. Skill nào khuyên thêm thư viện/build step → bỏ phần đó, giữ process.

---

## D. Nguyên tắc làm việc

### 1. Suy nghĩ trước khi code
> *"Đừng giả định. Đừng giấu chỗ mơ hồ. Nêu rõ đánh đổi."*

- Nói rõ giả định; hỏi khi chưa chắc chắn.
- Khi yêu cầu có nhiều cách hiểu → trình bày hết các cách, không tự ý chọn một cách trong im lặng.
- Thấy cách đơn giản hơn thì lên tiếng, sẵn sàng phản biện.
- Gặp chỗ chưa rõ thì dừng lại, chỉ ra chính xác điểm mơ hồ và hỏi.

### 2. Đơn giản là trên hết
> *"Code tối thiểu giải quyết đúng vấn đề. Không làm dư."*

- Không thêm tính năng không được yêu cầu.
- Không trừu tượng hoá (abstraction) thứ chỉ dùng một lần.
- Không thêm tính linh hoạt / cấu hình mà không ai cần.
- Không xử lý các case lỗi không thể xảy ra.
- Rút gọn code phình to (vd 200 dòng → 50 dòng) khi có cơ hội hợp lý.
- Tự kiểm: *một senior engineer có nói "phức tạp quá" không?*

### 3. Thay đổi phẫu thuật
> *"Chỉ động vào thứ bắt buộc. Chỉ dọn đống mình bày ra."*

- Để yên code/comment/format xung quanh không liên quan đến yêu cầu.
- Không refactor code đang chạy tốt.
- Tuân theo style sẵn có của theme (xem phần **E. Quy ước dự án**).
- Dead code không liên quan thì **báo lại**, đừng tự ý xoá.
- Xoá import/biến/hàm mà chính sửa đổi của mình vừa làm thừa ra.
- Phép thử: *mỗi dòng thay đổi phải truy ngược được về yêu cầu của user.*

### 4. Thực thi theo mục tiêu — kiểm chứng bằng mắt
> *"Định nghĩa tiêu chí thành công. Lặp tới khi kiểm chứng được."*
> *(Theme này **không có test suite** → tiêu chí thành công kiểm bằng quan sát thực tế.)*

- Biến yêu cầu mơ hồ thành tiêu chí **kiểm được bằng quan sát**: trang render đúng? responsive ở 640/768/1024px? hover/accordion/animation chạy đúng? `prefers-reduced-motion` được tôn trọng? hoạt động khi WooCommerce bật và tắt?
- Việc nhiều bước → liệt kê plan đánh số ngắn gọn, mỗi bước kèm cách kiểm chứng.
- **Kiểm chứng bằng cách chạy thật** trên trình duyệt (playwright có ở gốc repo), không chỉ đọc code rồi tuyên bố xong.
- Không bịa ra lệnh test/CI không tồn tại; dựa vào kiểm chứng trực quan + `php -l` (syntax check) khi cần.

---

## E. Quy ước dự án

> Rút ra từ codebase hiện có. Code mới phải **trông giống** code xung quanh.

### 5. Kiến trúc & tổ chức file
> *"Đúng chỗ, đúng tên."*

- `functions.php` **chỉ** `require_once` các file trong `inc/`; **mọi logic nằm trong `inc/`** (nạp `helpers.php` đầu tiên).
- Mỗi page-template có **1 file CSS** (và **1 file JS** nếu cần) riêng, đặt tên kebab-case trùng tên template: `page-templates/template-shipping-returns.php` → `assets/css/shipping-returns.css` + `assets/js/shipping-returns.js`.
- Template parts gom theo folder từng trang: `template-parts/{trang}/`, với tiền tố `section-` (một section đầy đủ), `tile-` (thẻ/component nhỏ), `data-` (file dữ liệu).
- **Tách dữ liệu khỏi markup:** data đặt trong hàm `dg_{feature}_data(): array` (có `apply_filters` để mở rộng); `require_once locate_template(...)` file data **trước** khi render rồi gọi hàm bên trong template-part.
- Override template WooCommerce đặt trong `woocommerce/`.

#### 5a. Folder loader pattern (khi 1 concern có nhiều file con)
> *"1 concern = 1 folder + 1 loader PHP cùng tên."*

Chức năng có **≥ 2 file PHP cùng concern** → gom vào folder con dưới `inc/`, tạo **loader** ở `inc/` chỉ `require_once` các file con (không logic). `functions.php` require **loader**, không require từng file con.

```
inc/cart-functions.php   -> inc/cart/{page-setup,url,operations,identifiers,template-redirect}.php
inc/approval-handler.php -> inc/careers/{approval-route,approval-emails,approval-ics,approval-decision}.php
inc/woocommerce.php      -> inc/woocommerce/{general,shop,single-product,cart,checkout,...}.php
inc/ajax-handlers.php    -> inc/ajax/{brevo,careers,cart,contact,newsletter,returns,reviews,wishlist,...}.php
inc/widgets.php          -> inc/widgets/class-dg-{name}.php
inc/enqueue.php          -> inc/enqueue/{tailwind-config,styles,scripts}.php
inc/helpers.php          -> inc/helpers/{woocommerce,ui-components,utilities}.php
```

- Folder con: concern số ít, kebab-case (`inc/cart/`, `inc/careers/`, `inc/ajax/`, `inc/widgets/`).
- Loader: concern + hậu tố (`cart-functions.php`, `approval-handler.php`) hoặc trùng tên concern (`woocommerce.php`, `helpers.php`).
- 1 concern chỉ 1 file -> đặt phẳng ở `inc/`, không tạo folder.
#### 5b. Template Organization — tách data/logic khỏi markup
> *"Template phải pure: nhận data qua hàm, không logic inline."*

- **Data file riêng:** `template-parts/{concern}/data-{name}.php` chứa `dg_{name}_data(): array` (kèm `apply_filters` để mở rộng). `require_once locate_template(...)` file data **trước** khi render, rồi gọi hàm trong template-part.
- **Helper chung:** `dg_render_template( $slug, $context ): string` — wrap `locate_template` + `ob_get_clean`.
- **Không logic inline:** block `<?php ... ?>` chỉ là data binding hoặc control flow, KHÔNG business logic.

**Email:** body HTML ở `template-parts/emails/`, **không** `ob_start()` với HTML nhúng trong PHP. Mỗi email 1-3 file, kebab-case, flat:

```
template-parts/emails/approval.php          <- body chinh (luon co)
template-parts/emails/approval-header.php   <- header, khi body > 100 dong
template-parts/emails/approval-footer.php   <- footer (legal, unsubscribe)
template-parts/emails/data-approval.php     <- dg_approval_email_data()
```
#### 5c. Tiêu chí tách folder con vs. để phẳng
> *"Tách khi có nhiều file cùng concern + mỗi file > 20 dòng."*

| Tình huống | Hành động |
|---|---|
| 1 concern, 1 file PHP | Đặt phẳng ở `inc/` |
| 1 concern, 2-3 file PHP, mỗi file < 50 dòng | Có thể gộp 1 file, hoặc tách folder loader |
| 1 concern, ≥ 2 file PHP, có file > 50 dòng hoặc ≥ 3 file | **Tạo folder + loader** |
| File là class OOP đơn giản (< 100 dòng) | Đặt phẳng ở `inc/` |
| File là class OOP phức tạp (> 100 dòng, hoặc có companion interfaces/traits) | **Tách `class-dg-{name}.php` riêng**, đặt ở folder con `inc/{concern}/` |
| File là data array lớn cho 1 trang | Tách `data-{trang}.php` ở `template-parts/{trang}/` |
| File là section HTML riêng | Tách `section-{n}.php` ở `template-parts/{trang}/` |

#### 5d. CSS & Asset File Organization
> *"1 concern = 1 file. Không tách nhỏ, không duplicate token."*

**CSS** — phẳng trong `assets/css/`, không folder con:

- Global: `style.css` (token `:root` — **single source of truth**), `main.css` (base/typography/layout), `woocommerce.css` (conditional). Không có file `responsive.css` — breakpoint nằm **cùng file chủ sở hữu** của component (vd `header-nav.css` §4b, `home.css` §RESPONSIVE, `cart.css` §640px) để tránh rule mồ côi không ai enqueue.
- Page-specific: `{page-slug}.css` trùng slug template (`template-shop.php` -> `shop.css`). **1 page = 1 file**; > 1000 dòng thì bàn trước.
- Header comment: `/* ==== DRAGON GLOW — {PAGE} STYLES ==== */`.

**Token** (chi tiết ở §8a, §8c):

- Tất cả token ở `style.css` `:root`. **KHÔNG** duplicate ở page CSS.
- Dùng ở nhiều trang -> primitive + semantic global. Một trang -> semantic scoped.

**JS** — `assets/js/`, mỗi file 1 module gắn 1 feature/page:

- Top-level: `{page-slug}.js` (cặp với CSS cùng tên), `main.js` (global).
- `lib/` cho module shared (dùng ≥ 2 trang) hoặc global `window.DG*`.
- Enqueue: mỗi file top-level 1 handle `dg-{slug}`, dependency `dg-main`.

**Cache busting:** sửa CSS/JS -> bump `DG_VERSION` (`functions.php`). WP nối `?ver=`.
#### 5e. Styling Strategy — CSS file, không inline (trừ 4 ngoại lệ)
> *"Style thuộc file CSS, không HTML template."*

- 🚫 Cấm `style="..."` và `<style>` block trong template.
- ✅ Luôn tạo class BEM ở page CSS, apply qua class.

**4 ngoại lệ hợp lệ:**

| # | Use case | Ví dụ |
|---|---|---|
| 1 | CSS variable bind runtime data | `style="--progress: 60%;"` |
| 2 | Dynamic layout value | `style="grid-column: span 2;"` |
| 3 | SVG inline (không load được CSS ngoài) | `<svg style="fill: currentColor;">` |
| 4 | Email HTML (client không load CSS ngoài) | `style="color:#fff;"` trong email |

**Không phải ngoại lệ:** `style="color: blue;"`, `style="margin: 10px;"`, hard-code màu, `<style>` block — tất cả phải thành class + token.

**JS runtime style (được phép):** `el.style.transform` (animation), `el.classList.toggle("is-active")` (ưu tiên hơn inline), `el.style.setProperty("--custom", v)` (scoped dynamic).

**Customizer runtime CSS:** dùng `wp_add_inline_style` trong `inc/enqueue/styles.php`, **không** trong template.
#### 5g. Selectors phải khớp DOM thực tế, không assume hoặc hard-code
> *"Selector dựa giả định = bug ẩn. Luôn inspect DOM thật, target via theme-controlled class."*

**Nguyên tắc cứng:**

1. **Trước khi viết selector, inspect DOM thật** (F12 → Elements).
   - Không assume DOM mặc định của plugin hoặc library.
   - Theme có thể refactor layout custom bất kỳ lúc nào.
   
2. **Target bằng class theme-controlled** (`dg-{name}`) là an toàn nhất.**
   - ✅ `.dg-product-card` — theme-controlled, safe
   - ⚠️ `.product` — might be from WC core, could change
   - ❌ `div:nth-child(3) > span` — brittle, layout-dependent
   
3. **Nếu selector dựa trên DOM từ plugin/library, document ngay trong comment:**
   ```css
   /* .wc-block-product__title — from WooCommerce Blocks (v8.0+)
      Inspect to confirm this selector still exists in current WC version */
   .wc-block-product__title {
     color: var(--product-title-color);
   }
   ```
   
4. **Visual parity rule:** 2 elements cùng vai trò (vd "Proceed to Checkout" vs "Place Order" buttons) →
   - **đối chiếu visual trước khi commit** (size, color, spacing phải cùng).
   - **Nếu khác DOM structure:** thêm comment giải thích tại sao.
   
5. **Không target chung cho khác loại element:**
   ```css
   /* ❌ WRONG — cộng gom */
   .button, .btn, [role="button"] { color: blue; }
   
   /* ✅ CORRECT — explicit, controllable */
   .dg-button { color: blue; }
   .dg-card__action { color: var(--action-color); }
   ```

#### 5h. Đối chiếu tên file CSS / JS ↔ page template
> *"CSS, JS, data, section — tất cả phải đối chiếu 1-1 qua slug."*

Xem bảng mapping đầy đủ trong phiên bản cũ của `CLAUDE.md` (dòng 316-357).

### 6. Quy ước PHP
> *"An toàn, có tiền tố, dịch được."*

- Hàm prefix `dg_`; class prefix `DG_`, PascalCase. Tên file = tên class: `class-dg-product.php` ↔ `DG_Product`.
- Đầu **mọi** file PHP: docblock `@package Dragon_Glow` + `defined( 'ABSPATH' ) || exit;`.
- **Luôn escape output:** `esc_html()`, `esc_attr()`, `esc_url()`.
- **Luôn i18n** với text-domain `'dragon-glow'`.
- Dùng type hints PHP 8.0+ (`: bool`, `: array`, `: string`, `: void`).
- **Mọi comment (docblock, inline) viết bằng tiếng Anh** — chuẩn quốc tế.
- **Mọi content hiển thị cho user viết bằng tiếng Anh** — dùng i18n để dịch qua `.po/.mo`.

### 7. Tải assets (enqueue)
> *"Tập trung, có điều kiện, có version."*

- **Mọi** enqueue CSS/JS nằm ở `inc/enqueue.php` (single source of truth).
- Tải **có điều kiện** theo trang: `is_page_template()` hoặc WooCommerce conditional (`is_shop()`, `is_product()`, `is_cart()`).
- Handle đặt `dg-{feature}`; version dùng hằng `DG_VERSION`; CSS trang phụ thuộc `dg-main`.
- JS thường: `wp_enqueue_script( handle, src, deps, DG_VERSION, true )` (footer).
- JS dùng `import` (Motion ES module) → `wp_enqueue_script_module(...)`.
- Truyền data PHP→JS qua `wp_localize_script`.

### 8. CSS
> *"BEM có tiền tố, dùng token, responsive & accessible."*

- Class theo **BEM với tiền tố `dg-`**: block `dg-tile`, modifier `dg-tile--free`, trạng thái `.is-open` / `.is-highlight`.
- Dùng **design token**, tránh hard-code: màu `--color-*`, spacing `--wp--custom--spacing--*`. Token định nghĩa ở `style.css` (`:root`) và Tailwind config (trong `enqueue.php`).
- Breakpoints chuẩn của theme: **640 / 768 / 1024px**. Kích thước fluid dùng `clamp()`.
- **Bắt buộc accessibility:** có khối `@media (prefers-reduced-motion: reduce)` để tắt animation, và `:focus-visible` cho phần tử tương tác.
- **Language-Agnostic Adaptive Responsive (§8g):** bố cục thích nghi theo không gian và nội dung, không theo mã ngôn ngữ. Kiểm tra EN, DE và chuỗi dài trên Local.
- **Gộp `@media` theo breakpoint:** mỗi prelude = **một** block duy nhất, đặt ở `§RESPONSIVE` cuối file; không bao giờ merge `639`/`640`, `767`/`768`, `1023`/`1024`. Chi tiết + 4 ngoại lệ cascade ở **§8d**. Hai tầng laptop/desktop + cấm `width: 1024px` ở **§8e**. Text selection — không blanket `user-select: none`, giới hạn UA của `<button>`/`<a href>` ở **§8f**.
- Comment phân khu theo style sẵn có (dải `═══` cho SECTION lớn).

#### 8a. Design Token System — LUÔN dùng CSS variables, KHÔNG hard-code
> *"Define once, use everywhere. Hard-code = tech debt."*

**Ba lớp token** (Primitive → Semantic → Component), tất cả sống ở `style.css` `:root`:

```css
/* Layer 1 — Primitive: raw values only */
--color-accent-gold: #C9A24B;
--gold-rgb: 201, 162, 75;

/* Layer 2 — Semantic: purpose-driven, cross-page */
--filter-item-text-active: var(--color-accent-gold);
--filter-item-bg-active: rgba(var(--gold-rgb), 0.1);

/* Layer 3 — Component: state-specific */
--filter-item-font-weight-active: 600;
```

**Quy tắc cứng:**

- Component CSS chỉ dùng `var(--token)`. Không `#hex`, không `rgb()`, không `px` cho spacing/typography.
- Token dùng ≥ 3 trang → semantic ở `style.css`. Chỉ một component → token riêng (§8c).
- Hard-code **không bao giờ** trong production. Prototype thì phải có `/* TODO: tokenize */`.
- Đổi style: sửa **token trước**, component sau. Rồi bump `DG_VERSION`.

**Refactor hard-code → token:** grep `rgba|rgb|#[0-9a-f]` → group theo concern → define token ở `style.css` → replace bằng `var()` → visual regression → bump `DG_VERSION`.
#### 8b. KHÔNG dùng Tailwind Forms plugin — tự viết reset trong CSS theme
> *"Xoá root cause tốt hơn tăng specificity ở từng input."*

**Quy tắc (áp dụng cho code mới):**

- 🚫 **CẤM** thêm `?plugins=forms` (hay Tailwind CDN plugin nào) vào URL `cdn.tailwindcss.com` ở `inc/enqueue/scripts.php`.
- 🚫 **CẤM** style input/select/textarea mới bằng Tailwind utility trực tiếp (`border-0 border-b ... focus:ring-0`) rồi dựa vào reset của `@tailwindcss/forms`.
- ✅ **Tự viết** reset trong CSS trang theo BEM (`dg-{page}__input`) — theme vốn đã làm vậy ở `account.css`, `shop.css`, `cart.css`.

```css
/* ✅ tự viết reset, không phụ thuộc Tailwind Forms */
.dg-contact-form__select {
  appearance: none;
  -webkit-appearance: none;
  border: 1px solid var(--token-border);
  background-color: var(--token-surface);
}
.dg-contact-form__select:focus { border-color: var(--token-border-focus); }
```

**Lý do:** Tailwind nạp qua `<script>` CDN, tự inject `<style>` vào `<head>` **lúc runtime** → luôn đứng sau CSS theme, thắng khi specificity hoà (`[type="text"]` = `.dg-*__input` = 0,1,0). Giữ `plugins=forms` là chấp nhận rủi ro đè `border`/`background` của mọi input mới.

**Ngoại lệ giữ nguyên:** `template-contact.php` vẫn dùng Tailwind utility trực tiếp — sơ xuất cũ, không sửa. Quy tắc này chỉ áp dụng cho input/select/textarea **mới**.
#### 8c. Component Style Isolation — token riêng cho component, KHÔNG mượn token global
> *"Mượn token global = sửa theme chỗ khác, component này đổi theo bất ngờ."*

**Quy tắc:** cần style riêng cho một component → tạo token riêng. **KHÔNG** dùng `--color-secondary`, `--color-tertiary`, `--color-accent` cho style cục bộ.

**Ba cách sai** (đều dẫn tới style pollution):

```php
<!-- sai 1: Tailwind class trỏ token global -->
<div class="bg-secondary text-secondary-container">

<!-- sai 2: component CSS mượn token global -->
.dg-hero__badge { color: var(--color-secondary); }
```

```css
/* sai 3: hard-code rồi tưởng là đã tách */
.dg-hero__title { color: #a9371e; }
```

**Cách đúng — 3 lớp:**

```css
/* style.css :root — Primitive (chỉ khi theme chưa có màu này) */
--warm-reddish-brown: #a9371e;
--coral-accent: #fd7455;

/* style.css :root — Semantic, scoped cho hero (KHÔNG tái dùng trang khác) */
--hero-gradient: linear-gradient(to right, var(--warm-reddish-brown), var(--coral-accent), var(--warm-gold));
--hero-badge-bg: rgba(var(--gold-rgb), 0.1);
--hero-badge-text: var(--gold-500);
```

```css
/* home.css — component rule, dùng token scoped */
.dg-home-hero__gradient-text { background-image: var(--hero-gradient); }
.dg-home-hero__badge { background: var(--hero-badge-bg); color: var(--hero-badge-text); }
```

```php
<!-- template dùng class BEM, KHÔNG dùng Tailwind gradient -->
<span class="dg-home-hero__gradient-text">
```
### Chọn lớp token — 4 câu hỏi

Hỏi lần lượt, dừng ở câu đầu tiên trả lời YES:

| # | Câu hỏi | YES → |
|---|---|---|
| 1 | Dùng ở **≥ 3 trang**? | Semantic ở `style.css`, dùng chung (vd `--color-accent`) |
| 2 | Đổi token global có **ảnh hưởng component khác**? | Token scoped ở `style.css` (vd `--hero-gradient`), chỉ dùng trong CSS trang đó |
| 3 | Đang dùng token global (`secondary`, `tertiary`, `accent`) mà component **phải** theo theme? | Giữ token global — hợp lý (vd error message luôn dùng `--error`) |
| 4 | Giá trị đang **hard-code** (`#a9371e`, `rgba()`, `px`)? | Tạo primitive + semantic token ở `style.css` |

Không YES câu nào → đã đúng.

**Token sống ở đâu:**

| Loại | Định nghĩa | Dùng trong | Đổi thì ảnh hưởng |
|---|---|---|---|
| Primitive | `style.css :root` | Semantic token | Toàn theme |
| Semantic (global) | `style.css :root` | Nhiều file CSS trang | Nhiều trang |
| Semantic (scoped) | `style.css :root` | Một file CSS trang | Một section |
| Component | `{page}.css` | Template qua class BEM | Chỉ styling component đó |

**Checklist trước khi style component mới:**

- [ ] Màu / size / spacing mới đã có token trong `style.css` chưa?
- [ ] Token đó scoped đúng chưa (`--hero-*`, `--shop-filter-*`)?
- [ ] Có dùng Tailwind class tham chiếu token global không? → thay bằng class BEM + rule dùng component token
- [ ] Đổi style này có ảnh hưởng trang khác không? → nếu có, tách token riêng
- [ ] Còn giá trị hard-code nào không? → extract thành token
#### 8d. Media Query — gộp mỗi breakpoint thành MỘT block trong §RESPONSIVE
> *"1 breakpoint = 1 block. Rải 27 block `min-width: 768px` khắp file thì không ai audit được."*

**Quy tắc:** trong mỗi file CSS, **mọi `@media` có prelude giống hệt nhau** phải nằm trong **một block duy nhất**, đặt ở section `RESPONSIVE — CONSOLIDATED BREAKPOINT GROUPS`/`SECTIONS` ở cuối file, sau toàn bộ base rules.

**"Cùng prelude" = so khớp nguyên văn** (sau khi trim), **không** phải "cùng ý nghĩa":

| Gộp thành 1 | KHÔNG BAO GIỜ gộp |
|---|---|
| 27 block `(min-width: 768px)` → 1 | `767` ≠ `767.98` ≠ `768` ≠ `769` |
| 5 block `(max-width: 767px)` → 1 | `639` ≠ `639.98` ≠ `640` ≠ `641` ≠ `638` |
| `(min-width: 1024px) and (max-width: 1279px)` → 1 | `1023` ≠ `1023.98` ≠ `1024` ≠ `1024–1279` = `1024–1279.98` |
| `(prefers-reduced-motion: reduce)` → 1 | `445.5` (nửa pixel) giữ riêng |
| | `min-768 and max-1023` ≠ `min-768` ≠ `max-1023` |

**Thứ tự block trong §RESPONSIVE** — phải giữ đúng chuỗi cascade gốc:

1. `min-width` **tăng dần** (640 → 641 → 768 → 1024 → 1280)
2. `max-width` **giảm dần** (1279 → 1023 → 768 → 640 → 480) — rộng trước, hẹp sau
3. bounded range (`min` + `max`) sau nhóm width
4. `hover` / `hover: none` / `pointer` sau width
5. `prefers-reduced-motion: reduce` **chốt cuối file** — opt-out luôn thắng

**Ngoại lệ của chuỗi:** khi nhiều prelude cùng hit ở một viewport (vd `min-1024` + `min-1280` đều đúng ở 1024px không còn — xem §8e) → giữ **nguyên thứ tự xuất hiện trong file gốc**, không sắp lại theo độ rộng.

**4 trường hợp KHÔNG được dời** — media query **không** tăng specificity, nên vị trí là thứ tự cascade thật:

| Trường hợp | Dời đi thì vỡ gì |
|---|---|
| `@media` **lồng trong** `@supports` | dời ra root = mất feature guard (`contact.css` → `::picker(select)`) |
| `@media (hover: hover)` đứng **trước** `:focus-within` cùng specificity | hover đè focus ring khi đang gõ (`search-field.css`) |
| `:hover` đứng **trước** `:active` | hover nuốt phản hồi nhấn trên touch/mouse (`search-clear.css`) |
| `@keyframes` tĩnh khai báo **trước** keyframes gốc cùng tên | spinner quay trở lại thay vì đứng yên (`order-modal.css` `dg-spin`) |

→ Gặp case này: **giữ tại chỗ** + comment ngay trên block:
`/* KEPT IN PLACE (not moved to §RESPONSIVE): <lý do cascade>. */`

**Quy trình làm — thủ công từng file, KHÔNG viết script biến đổi:**

1. `Grep '^\s*@media'` trên file → lập danh sách prelude + số dòng.
2. Đọc rule bên trong mỗi block, xác định nó đang override rule nào (base hay block khác).
3. Prelude xuất hiện ≥ 2 lần → gom vào 1 block, **giữ nguyên thứ tự rule bên trong** như bản gốc.
4. Chỗ cũ để lại một dòng trỏ: `/* <điều kiện> → §RESPONSIVE (end of file). */`
5. Block gộp đặt trong §RESPONSIVE theo thứ tự ở trên; `prefers-reduced-motion` chốt cuối.
6. Kiểm chứng từng file bằng checklist dưới.

**Checklist sau mỗi file:**

- [ ] `{` / `}` cân bằng 100%?
- [ ] `Grep '^\s*@media'` → không còn 2 block cùng prelude?
- [ ] Line ending giữ nguyên (CRLF), 0 bare LF?
- [ ] Số newline cuối file **y hệt** bản gốc (không sinh dòng trống thừa)?
- [ ] Comment kiến trúc/BEM banner cũ vẫn còn (không xoá comment chỉ vì nó nằm cạnh block bị dời)?
- [ ] Mỗi chỗ dời có comment trỏ tới §RESPONSIVE?
- [ ] Thứ tự trong §RESPONSIVE đúng chuỗi: min tăng → max giảm → bounded → hover → reduced-motion?
- [ ] Các prelude gần nhau **không bị merge** (`639`/`640`, `767`/`768`, `1023`/`1024`, `x.98`/`x`)?
- [ ] Kiểm render thật theo §F ở 640 / 768 / 1024px + `prefers-reduced-motion`?

**Sau khi gộp xong cả batch:** bump `DG_VERSION` **một lần** cho toàn bộ batch (không bump từng file), rồi `Grep '^\s*@media'` toàn bộ `assets/css/*.css` xác nhận **0 prelude trùng** ở mọi file.

#### 8e. Hai tầng "laptop 1024–1279px" và "desktop ≥1280px" — KHÔNG dùng `width: 1024px`
> *"`width: 1024px` là hack 1 điểm ảnh. Luôn mô tả một dải, và luôn re-declare cho tầng trên."*

**Ba quy tắc cứng:**

1. 🚫 **CẤM `@media (width: 1024px)`** (và mọi `width: <số>px` đơn lẻ khác) trong code mới. Đây là query chỉ đúng ở **một** điểm ảnh: laptop 1152px, 1200px, 1279px rơi về base layout, trông như bug. Luôn dùng dải: `(min-width: 1024px) and (max-width: 1279px)`.
2. ✅ **Block layout desktop phải phủ cả hai tầng.** CSS không có mixin → nếu một rule layout trước đây nằm trong `min-width: 1024px` (tức áp cho *mọi* viewport ≥1024px), nó phải được khai báo **hai lần**: một lần trong dải laptop, một lần trong `min-width: 1280px`. Thiếu bản thứ hai → **≥1280px mất layout**, rơi về base mobile (sidebar biến mất, grid về 1 cột, icon header ẩn).
3. ✅ **Comment "keep in sync" bắt buộc.** Cặp khai báo trùng phải có comment ngay trên, ghi rõ lý do và nhắc sửa cả hai:

```css
/* Desktop (≥1280px) repeats these declarations below; CSS has no mixins,
   so keep both blocks in sync. */
@media (min-width: 1024px) and (max-width: 1279px) { /* … */ }
@media (min-width: 1280px) { /* … y hệt … */ }
```

**Điều gì KHÔNG cần re-declare:** rule **tinh chỉnh riêng cho laptop** (chữ Đức co lại, sticker nhỏ hơn, CTA compact, stats compact) — trước đây chúng nằm trong `width: 1024px`, tức **chưa bao giờ** áp cho desktop. Khi dải hoá, chúng vào block laptop và **không** chép sang desktop.

| Loại rule | Laptop 1024–1279 | Desktop ≥1280 |
|---|---|---|
| Layout (grid/split/sticky/sidebar) | ✅ | ✅ **bắt buộc chép** |
| Tinh chỉnh hẹp (font/`padding`/`gap` nhỏ) | ✅ | ❌ không chép |
| `display: none` cho UI mobile | ✅ | ✅ **bắt buộc chép** |

**Cạm bẫy đã gặp thật:** block `min-width: 1280px` đứng **sau** block `min-width: 1024px` trong cùng file, và **dựa vào** `padding-inline`/gutter khai báo ở block trước. Khi block trước co lại thành dải, tầng desktop mất luôn gutter → phải chép cả rule đó sang.

**Kiểm chứng bắt buộc** (không có test suite → kiểm bằng phân tích CSS, chính xác hơn chụp ảnh):

- Parse `HEAD` và bản đã sửa bằng `postcss`, đánh giá `matchMedia` từng prelude ở các mốc `800 / 1023` (phải **giống hệt**), `1024 / 1100 / 1279` (được phép khác — đây là thay đổi được yêu cầu), `1280 / 1440` (phải **giống hệt** về cả declaration **và thứ tự cascade**).
- Chiều ngược: mọi rule **active ở 1024px bản `HEAD`** phải vẫn active ở **cả** 1024, 1100 và 1279 của bản mới.

#### 8f. Text selection — mọi chữ đọc được đều phải bôi đen được
> *"Không được tước đi khả năng copy của người dùng chỉ để cho giao diện 'sạch'."*

**Hợp đồng:** `main.css` đặt `user-select: text` trên `html, body`. `user-select` **kế thừa**, nên **không** được có blanket `user-select: none` cho `button, a, label, [role=button]` — bản cũ có và hậu quả là giá sản phẩm, tổng đơn, nhãn nav, nhãn nút **không copy được**. Chỗ nào cần chặn thì chặn **cục bộ, có comment lý do**.

**Được phép `user-select: none` — chỉ 3 loại:**

| Loại | Ví dụ | Lý do |
|---|---|---|
| Sở hữu pointer gesture | `.dg-dob-wheel__col`, `.dg-avatar-editor__preview` | Drag để scroll/paint; cho chọn text sẽ giành mất gesture |
| Trang trí, không có nghĩa | `.dg-account-auth__corner-flourish` | Không ai copy, không phải nội dung |
| Không chứa text | `.dg-zoom-modal__image` (ảnh) | Không có gì để chọn |

Mọi thứ khác — kể cả `…` phân trang, số đếm, `label` checkbox, `summary` — **phải chọn được**.

**`pointer-events: none` KHÔNG phải lý do để thêm `user-select: none`.** Đo nhiều lần: drag qua text mà element/ancestor có `pointer-events: none` **vẫn chọn được** — drag rơi xuống container và native selection chạy qua text run. Pill trang "1" và nhãn "Prev" disabled đều `pointer-events: none` và đều chọn được. Đừng "sửa" chúng.

**Giới hạn UA — không phải thiếu CSS, đừng cố sửa:**

- Drag **không bắt đầu được** bên trong `<button>` hay `<a href>`. Đã thử 12 biến thể (`user-select: all|contain|text`, `-webkit-user-drag: none`, `draggable="false"`, `appearance: none`, `all: unset`, `<span>` con, `role="button"` trên `<div>`, `tabindex`) → **không cách nào**. Đây là hành vi cố định của Chrome/Edge/Safari.
- Vẫn chạm tới được bằng 3 cách: **double-click** chọn 1 từ, **triple-click / `Ctrl+A`** chọn tất cả, **drag từ ngoài quét qua** chọn được cả nhãn. Khi viết harness, phải nhận cả 3, đừng coi "drag từ trong" là tiêu chí duy nhất.

**Kiểm chứng** (không dùng `getSelection()` một mình — API này bỏ qua `user-select: none`, **chỉ drag chuột thật mới chứng minh browser từ chối**):

1. Audit: walk mọi text node **visible**, assert `getComputedStyle(parent).userSelect !== 'none'`. Đây là invariant đúng; `pointer-events` không tính.
2. Behaviour: drag thật + double-click trên chính các con số (price, qty, tổng đơn, badge).
3. `<input type="number">` không có text node và Chrome trả `selectionStart = null` → phải kiểm bằng **pixel diff** (`page.screenshot({clip})` trước/sau triple-click), với một `input type=text` làm control.
4. Harness có thể bị **navigation giết context** khi double-click link/`submit` button → cài capture-phase `click` → `preventDefault()` bằng `page.evaluate()` **sau khi load** (`addInitScript` chỉ áp cho navigation *sau* đó) hoặc `context.addInitScript` **trước** `goto`. **Không** chặn `mousedown`/`mouseup` — selection đến từ đó. Regression phải chạy lại **không** có guard.

**Ba cạm bẫy harness đã làm treo job thật (đo được, đừng đoán lại):**

| Cạm bẫy | Triệu chứng | Cách đúng |
|---|---|---|
| `mouse.move(x, y, { steps: n })` **trong khi chuột đang down**, với `javaScriptEnabled: false` | Promise **không bao giờ resolve** — treo tới khi bị kill. Tái hiện 3/3 trang (`/shop/`, `/`, `/cart/`); `steps: 0` xong trong **2ms**; không giữ chuột thì OK (240ms) | Đừng tắt JS của page. Dùng click guard thay thế |
| Không có `try/finally` quanh `browser.close()` | Treo/throw → close không chạy → Playwright giữ event loop → node không thoát → **16 process Chrome (~936 MB) sống sót** sau khi kill job | Luôn `try { … } finally { await browser.close() }` + hard timeout `setTimeout(...).unref()` |
| Đo `getBoundingClientRect()` **một lần** rồi dùng cho nhiều gesture | Gesture 1 pass, các gesture sau chọn trúng **text khác** (reveal animation làm rect lệch) | Đo lại + assert `elementFromPoint(x, y)` trúng chính element **ngay trước mỗi** gesture |

**Cross-drag không phải gesture vạn năng:** nó cần text selectable **bên trái** control để bắt đầu. Nút ở `x≈274` với padding trống bên cạnh → mousedown rơi vào khoảng trống, không selection nào bắt đầu. Với control đứng lẻ, dùng **double-click** (1 từ) hoặc **triple-click** (cả dòng) — cả hai đều là gesture người dùng thật.

#### 8g. Language-Agnostic Adaptive Responsive — bố cục theo không gian và nội dung

> Cùng một component dùng chung quy tắc bố cục cho mọi ngôn ngữ. Nếu nhãn tiếng Đức không vừa, hãy sửa cách component phân bổ chỗ, không thêm breakpoint cho tiếng Đức.

**Phạm vi:** bắt buộc với UI mới và phần giao diện đang sửa. Không tự refactor phần ngoài phạm vi. Các ví dụ chỉnh riêng theo ngôn ngữ trong changelog là lịch sử, không phải mẫu cho code mới.

**Thứ tự xử lý khi nội dung không vừa:**

1. **Đo trên DOM thật (§5g).** Xác định phần tử gây tràn, chiều rộng khả dụng của container, kích thước chữ, `gap`, `padding` và phần không được co (icon, số thứ tự). Kiểm tra cả trường hợp cùng viewport nhưng component nằm trong cột hẹp hơn.
2. **Cho bố cục tự thích nghi trước.** Dùng Grid `minmax(0, 1fr)` hoặc Flex với `min-inline-size: 0` trên phần cần co. Cho phép xuống dòng, đổi số cột hoặc xếp dọc khi thiếu chỗ. Ưu tiên `padding-inline`, `margin-inline` và `text-align: start` thay vì giả định chiều đọc.
3. **Điều chỉnh theo container khi cần.** Đặt `container-type: inline-size` trên phần tử cha có chiều rộng do layout xác định. Dùng `cqi` trong `clamp()` có giới hạn `rem` cho khoảng cách hoặc cỡ chữ của phần tử con; dùng `@container` khi chính component cần đổi bố cục. Có giá trị dự phòng đọc được khi không hỗ trợ. Token đặt theo vai trò ở `style.css :root` (§8a, §8c), không theo locale. Giữ `@media` cho thay đổi theo viewport và tuân thủ §8d–§8e.
4. **Giữ nội dung đầy đủ.** Cho văn bản xuống dòng tự nhiên; dùng `overflow-wrap: anywhere` có phạm vi cho chuỗi dài không có điểm ngắt. Chỉ dùng `white-space: nowrap` và `flex-shrink: 0` cho đơn vị cần nguyên vẹn, ví dụ số `01` ở Our Story. Nếu CTA cần một dòng, ưu tiên cho nút thêm chỗ hoặc chuyển hàng trước khi giảm cỡ chữ.

**Không dùng để vá layout:** `:lang(de)`, `[lang]`, class theo locale, nhánh PHP/JS theo `dg_lang`, token kiểu `--title-size-de`, `<br>` theo bản dịch hoặc JS đếm ký tự để chọn font. Không che lỗi bằng `overflow-x: hidden`, cắt chữ, chiều cao cố định hay thu nhỏ chữ vô hạn. Vẫn giữ `lang`, `dir`, i18n và định dạng số/tiền tệ đúng ngôn ngữ; ngoại lệ về hệ chữ hoặc hướng đọc phải có lý do cụ thể và kiểm chứng riêng.

**Checklist nghiệm thu trên WordPress Local (§F):**

- [ ] Dùng `target.cjs`, `openPage()` và `sweepWidths()` trên đúng template; đo EN và DE sau `document.fonts.ready` tại 320 / 640 / 768 / 1024 / 1279 / 1280 / 1440px và hai phía ngưỡng chuyển bố cục liên quan.
- [ ] Thử thêm nhãn dài hơn 30–50% và chuỗi không có khoảng trắng trong DOM kiểm thử, không sửa bản dịch thật. Với giá hoặc số lượng, thử cả giá trị dài có ký hiệu tiền tệ và dấu phân cách.
- [ ] Kiểm tra cả trang **và** component: không tràn ngang ngoài vùng cuộn chủ đích, không chồng lấn, cắt chữ, mất nút hoặc vỡ đơn vị cần giữ liền. Đo số dòng nếu thiết kế yêu cầu; không ép mọi bản dịch có cùng số dòng.
- [ ] Ghi rõ ngôn ngữ, kích thước đã thử, kết quả trước/sau và phần chưa kiểm chứng. Nếu Local trả 404 hoặc sai template, xử lý theo §F.6; bản xem trước không thay thế kiểm thử tích hợp.

### 9. Interactivity & Dynamic Behavior
> *"Vanilla JS, không framework. Lựa chọn tool dựa trên use case."*

**General Rules:**

- **No framework:** React, Vue, Svelte, hoặc framework khác = KHÔNG dùng. PHP templates + vanilla JS suffices.
- **Nào cần animation?** → Xử lý tùy từng scenario:
  - **Scroll reveal, stagger, spring physics** → `Motion vanilla API` (`import { animate, inView } from "motion"`)
  - **Simple show/hide** → CSS transitions + JS classList toggle
  - **Form validation, UI interactivity** → Vanilla DOM APIs (`querySelector`, `addEventListener`, etc.)
  
- **Bundler/build step:** ❌ KHÔNG. Mọi thư viện nạp qua **CDN ES modules**.

**Motion Animation Pattern (khi cần Motion):**

- Use **Motion vanilla API** ONLY: `import { animate, inView, scroll } from "https://cdn.jsdelivr.net/npm/motion@11/+esm"`
- **KHÔNG bao giờ** dùng `motion/react`, `<motion.div>`, `whileHover`, `useScroll`.
- Skill chuyên dụng: `.claude/skills/motion-animations/SKILL.md`

**JavaScript Structure Pattern (tất cả scripts):**

```js
'use strict';

(function() {
  // Respect prefers-reduced-motion
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  
  // Init functions
  function initComponentA() { /* ... */ }
  function initComponentB() { /* ... */ }
  
  // Enqueue on DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    if (!prefersReduced) initComponentA();
    initComponentB();
  });
})();
```

**Enqueue Strategy (centralized ở inc/enqueue.php):**

```php
// Plain script (IIFE wrapper)
wp_enqueue_script( 'dg-shop', DG_URI . '/assets/js/shop.js', array( 'dg-main' ), DG_VERSION, true );

// ES module (dùng import Motion)
wp_enqueue_script_module( 'dg-product-slider', DG_URI . '/assets/js/product-slider.js', array(), DG_VERSION );

// Shared lib
wp_enqueue_script( 'dg-cart-api', DG_URI . '/assets/js/lib/cart-api.js', array( 'dg-main' ), DG_VERSION, true );
```

**FOUC (Flash of Unstyled Content) Guard:**

- Template: `<html class="dg-js">` (add khi JS enabled)
- CSS: `.dg-js [data-sr] { opacity: 0; }` (hide reveal elements initially)
- JS: Animate elements visible after load

**Tránh Anti-Patterns:**

- ❌ Inline event handlers: `<button onclick="...">` → Use `addEventListener` thay
- ❌ Global functions: `window.initStuff = () => {}` → Use IIFE + closure thay
- ❌ jQuery hoặc library lạc quẻ → Vanilla DOM APIs là sufficient
- ❌ Modify built-in prototypes: `Array.prototype.custom = ...` → Use utility functions thay

---

## F. Kiểm chứng thay đổi — CHỈ TRÊN LOCAL

> **Quy tắc số 1 của section này: mọi kiểm chứng chạy trên localhost. Không bao giờ trên host thật.**

### F.0 Vì sao — sự cố thật đã xảy ra

Ngày 2026-12-16, `dragonglow.freehosting.dev` bị InfinityFree suspend:

> *"This domain has been suspended for reaching server limits or similar."*

Nguyên nhân là chính các harness kiểm chứng trong `tmp-resp/`, không phải người dùng site:

| Nguyên nhân | Bằng chứng đo được (2026-12-16) |
|---|---|
| Harness hard-code domain thật | **345 file**, **414 occurrence** `dragonglow.freehosting.dev` |
| Cache buster `cb=Date.now()` trên mỗi `goto` | **127 chỗ** → mỗi request là một cold PHP boot, không gì được cache |
| `Promise.all` bắn request song song | **31 chỗ** → nhân số entry process đồng thời |
| Tổng số `goto` trong toàn bộ harness | **486** |
| Tổng số harness script | **522 file** |

Shared hosting giới hạn **~20 entry process đồng thời**. Một lượt sweep 9 viewport × 3 ngôn ngữ × `Promise.all` vượt ngưỡng đó ngay, và InfinityFree khoá domain — mất cả site lẫn khả năng lấy dump DB.

### F.1 Ba luật cứng

1. **Target luôn là localhost.** Dùng `tmp-resp/lib/target.cjs` (`baseURL`, `openPage`, `sweepWidths`). Không viết `page.goto('https://dragonglow...')` trong bất kỳ file nào, kể cả file nháp.
2. **Không bao giờ chạy harness với `DG_BASE` trỏ host thật.** Biến môi trường chỉ dùng để trỏ sang một local khác (port khác, Docker). Kiểm trước khi chạy:
   ```powershell
   $env:DG_BASE   # phải là localhost/... — nếu là https://dragonglow.freehosting.dev thì DỪNG
   ```
3. **Không gỡ các biện pháp bảo vệ trong `target.cjs`.** `openPage()` cố tình (a) bỏ `cb=` cache buster, (b) `route.abort()` ảnh + analytics. Đó không phải "tối ưu cho nhanh" — đó là thứ giữ số request ở mức 1 load/trang thay vì 3–9.

### F.2 Quy trình chuẩn

```powershell
# 1. Bật local (idempotent — tự start Apache/MySQL, tự tạo junction theme)
powershell -ExecutionPolicy Bypass -File scripts\local-wp-setup.ps1 -WooCommerce on

# 2. Smoke test: phải trả về 200 ở cả 10 trang, KHÔNG gọi ra ngoài
node tmp-resp/lib/smoke.cjs

# 3. Chạy harness cụ thể (mỗi file tự resolve qua target.cjs)
node tmp-resp/lib/wc-off-surface.cjs
```

### F.3 Sweep nhiều viewport — resize tại chỗ, không reload

```js
// ✅ ĐÚNG — 1 request, 9 lần đo
const { page, done } = await openPage(browser, { path: '/shop/' });
const rows = await sweepWidths(page, [320, 390, 640, 768, 1024, 1280, 1440], () => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));

// ❌ SAI — 7 request, và trên shared hosting là 7 entry process
for (const w of [320, 390, 640, 768, 1024, 1280, 1440]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto(url);          // ← reload cho mỗi viewport
}
```

`setViewportSize()` **không** gây network request. `page.goto()` mới gây. Đây là khác biệt giữa 1 và 7 lượt truy cập trên mỗi lần sweep.

### F.4 Checklist trước khi chạy bất kỳ harness

- [ ] `$env:DG_BASE` trống hoặc là `localhost`?
- [ ] File harness dùng `target.cjs`, không hard-code domain? (`Select-String -Path <file> -Pattern 'freehosting\.dev'` phải rỗng)
- [ ] Không có `Promise.all` bọc quanh `goto`?
- [ ] Không có `cb=${Date.now()}` trong URL?
- [ ] Nếu sweep nhiều viewport: dùng `sweepWidths()`, không loop `goto`?

### F.5 Nếu buộc phải kiểm tra host thật

Chỉ khi không thể tái hiện lỗi trên local (bug do dữ liệu, do hosting, do CDN). Khi đó:

- **1 request mỗi lần**, thủ công, không harness.
- Không chạy song song, không sweep.
- Không bao giờ để một harness trong repo có target là host thật — chạy xong xoá file hoặc dùng `DG_BASE` dạng biến tạm.

### F.6 Kiểm chứng bắt buộc trên WordPress Local thật

- Mọi thay đổi giao diện, PHP, JavaScript hoặc WooCommerce phải chạy qua WordPress Local thật với theme đang sửa. Kiểm tra đúng URL local, phiên bản asset, plugin và dữ liệu liên quan trước khi kết luận. HTML dựng riêng, mock, lint và kiểm tra tĩnh chỉ bổ trợ, không thay thế kiểm thử tích hợp.
- Nếu Local lỗi hoặc thiếu dữ liệu để tái hiện: chẩn đoán và khắc phục an toàn hoặc báo rõ phần bị chặn, bằng chứng đã có và bước còn thiếu. Không báo đã kiểm chứng đầy đủ, không chuyển sang host thật. Ngoại lệ §F.5 không thay thế điều kiện này.
- Đồng bộ một chiều từ bản xuất production được phép sang Local. Xác minh nguồn và ngày xuất, sao lưu Local trước, ưu tiên nhập vào DB mới, thay URL an toàn cho dữ liệu serialized. Không commit bản xuất hoặc thông tin bí mật. Ẩn danh dữ liệu khách hàng, chặn gửi mail, webhook và thanh toán thật trước khi chạy. Không coi bản dump cũ hoặc xuất từ localhost là dữ liệu production hiện tại.
- Với frontend, dùng Playwright qua `target.cjs` trên trang WordPress thật, kiểm tra DOM, Console, Network và ngôn ngữ liên quan. Với luồng mua hàng, đối chiếu biến thể, giá và thuế từ trang sản phẩm đến Cart và Checkout theo phạm vi sửa, không tạo giao dịch thật. Ghi rõ các bước đã chạy và chưa chạy.

Trước khi tuyên bố xong, hãy verify **trên local**:

- Mở trang liên quan trên trình duyệt (playwright có ở gốc repo) và **quan sát**: render đúng, đúng layout/section, animation chạy mượt.
- Kiểm **responsive** ở 3 mốc **640 / 768 / 1024px**.
- Bật "reduce motion" của OS → animation phải tắt, nội dung vẫn hiển thị đầy đủ.
- Nếu đụng phần WooCommerce: thử cả khi plugin **bật** và **tắt** (theme có cơ chế mock khi WC tắt).
- Với file PHP vừa sửa: kiểm cú pháp bằng `php -l` nếu môi trường cho phép.

---

## G. Integration với .cursor/skills WordPress ecosystem

### Khi nào invoke WordPress skills

**Luôn bắt đầu với:**
```bash
node .cursor/skills/wp-project-triage/scripts/detect_wp_project.mjs
```

**Routing theo intent:**

- **Performance audit** → `.cursor/skills/wp-performance/`
- **WP-CLI operations** → `.cursor/skills/wp-wpcli-and-ops/`
- **Custom REST endpoint** → `.cursor/skills/wp-rest-api/`
- **PHPStan static analysis** → `.cursor/skills/wp-phpstan/`
- **Companion plugin cần tạo** → `.cursor/skills/wp-plugin-development/`
- **Câu hỏi kiến trúc / quan hệ giữa các file** → `.cursor/skills/graphify/` (xem §C.1)

**KHÔNG invoke:**

- `wp-block-themes` — Dragon Glow là classic theme
- `wp-block-development` — không develop custom Gutenberg blocks
- `wp-interactivity-api` — không dùng @wordpress/interactivity

### Guardrails khi làm việc với WordPress skills

1. **Confirm project type trước**: classic theme trong full site repo.
2. **Prefer theme conventions**: BEM CSS + vanilla JS, không thêm build step.
3. **Respect PHP/WP version**: PHP 8.0+, WP 6.4+.
4. **Follow WooCommerce integration patterns** đã có trong `inc/woocommerce/`.

---

## H. Changelog

> Đầy đủ ở `docs/CHANGELOG.md`. Dưới đây chỉ là mốc gần nhất — lịch sử không cần nạp mỗi phiên.

- `2026-12-21n`: **Footer links — dot separated from the label by an 8px gap (was touching).** User: *"trong hình là kết quả sau khi bạn làm thì dot đang dính sát vào link nên bạn hãy thêm khoảng cách phù hợp"*. Root cause: `2026-12-21m` set `--footer-link-nudge-x: 4px` with dot left `-4px` and size `5px`, so the active/hover label started only **1px** right of the dot (`gap = nudge − dotWidth`). Fix: `style.css :root` adds `--footer-link-dot-gap: 8px`; `--footer-link-nudge-x: 4px → calc(var(--footer-link-dot-size) + var(--footer-link-dot-gap))` (`13px`) so the label moves right by dot + gap while `--footer-link-dot-left` (now `calc(-1 * nudge)`) keeps the dot LEFT edge on the column `h5` edge (`dotLeft === hLeft`, `dotRight === hLeft + 5`, label `hLeft + 13`). `footer.css` has no rule change (all transforms consume the tokens); header comment updated. `DG_VERSION` → `1.20.23`. Verified localhost: `verify-dot-align.cjs` ALL PASS — 10 active checks (EN+DE × 768/1024/1100/1280/1440): `dotLeft === hLeft` (512 @1280), `gapDotToText === 8px`, nudge `matrix(1,0,0,1,13,0)`, 0px right overflow inside column; hover @1280 EN+DE `gap 8px`, dot `rgb(212,175,55)`; reduced-motion `gap 8px`, `transition 0s`. `verify-align.cjs` updated (`dotLeft === -13px`, nudge 13px) → ALL PASS. DE longest label ("Nutzungsbedingungen") still inside column at all widths (tightest 768px: 11.1px free). `php -l functions.php` clean, `smoke.cjs` PASS (pre-existing overflow unchanged). Screenshot: `tmp-resp/footer-active-styles/gap-dot-1280.png`. Not committed.

- `2026-12-21m`: **Footer links — when the gold dot appears, its LEFT edge aligns with the column heading (`h5`) vertical margin line.** User: *"tốt lắm nhưng tui muốn khi dot xuất hiện thì dot sẽ cùng lề dọc với thẻ `<h5 class="font-bold text-on-primary-container mb-6">Customer Care</h5>`"*. Root cause: after `2026-12-21l`, `--footer-link-dot-left: -0.8rem` (-12.8px) put the dot in the left gutter, protruding ~13px (translated to -8.8px on active/hover) to the left of `h5.left`. Fix: `style.css :root` `--footer-link-dot-left: -0.8rem → calc(-1 * var(--footer-link-nudge-x))` (-4px) — because the label nudges +4px via `translateX(4px)`, the dot lands at `link.un-nudged-left + 0` = exact column heading's left edge (`hLeft`). Comment block + token comment updated. `footer.css` header comment updated. No selector, markup, or JS change. `DG_VERSION` → `1.20.22`. Verified localhost (`tmp-resp/footer-active-styles/verify-dot-align.cjs`): ALL PASS — 10 active checks (EN+DE × 5 widths 768/1024/1100/1280/1440): `dotLeft === hLeft` (512 @1280), `dotRight === hLeft + 5`, `dotOpacity === 1`, `linkTransform === matrix(1,0,0,1,4,0)`; hover @1280 EN+DE `dotLeft === hLeft`, `dotBg rgb(212,175,55)`; reduced-motion hover `dotOpacity 1`, `dotLeft === hLeft`, `transition 0s`. `verify-align.cjs` updated expectation (`dotLeft === '-4px'`) and re-run → ALL PASS; `php -l functions.php` clean, `smoke.cjs` PASS (pre-existing overflow unchanged). Not committed.

- `2026-12-21l`: **Footer links — bỏ `padding-left` để chữ thẳng lề dọc với heading cột (`h5`) ở rest.** User: *"tôi muốn các thẻ `<ul class="space-y-4 text-sm text-on-secondary-container">…<a class="dg-footer-link">…</a></li></ul>` sẽ cùng lề dọc với thẻ `<h5 class="font-bold text-on-primary-container mb-6">Customer Care</h5>`"*. Root cause: `footer.css` §FOOTER LINK STATES đặt `padding-left: var(--footer-link-padding-left)` (1.15rem = 18.4px) để dành chỗ cho chấm vàng 5px → baseline đo trên localhost thấy mọi link lệch phải 18.4px so với `h5` ở mọi breakpoint ≥768px. Sửa: `assets/css/footer.css` bỏ `padding-left` trên `.dg-footer-link` (link box bắt đầu đúng tại lề cột); `style.css :root` bỏ token `--footer-link-padding-left`, đổi `--footer-link-dot-left: 0.35rem → -0.8rem` (chấm `::before` absolute nằm trong gutter trái của chữ: dot 5px tại `left: -12.8px`, cách chữ 7.8px, không bao giờ ảnh hưởng layout); comment token DE cập nhật bỏ phép cộng 18.4px; `DG_VERSION` → `1.20.21`. Chấm, màu `#D4AF37`, weight 600, nudge `translateX(4px)`, focus-visible, hover-only guard, reduced-motion giữ nguyên. Kiểm chứng localhost (`tmp-resp/footer-active-styles/verify-align.cjs`, EN+DE × 8 widths 320→1440): **ALL PASS** — ở 768/1024/1100/1280/1440 mọi link + text trái khớp `h5.left` (CARE `hLeft == linkLeft == textLeft`), link active `FAQ` = `hLeft + 4px` (`translateX(4px)`), rest `transform: none`, active `rgb(212,175,55)` 600 dot 5×5 `rgb(212,175,55)` opacity 1, hover + rest đúng, `padding-left: 0px` mọi width, EN `docOverflow 0`. `<768px` giữ nguyên căn giữa (block `text-align: center` có sẵn). Pre-existing/out of scope: DE 320 `ovf=34`, DE 390 `ovf=1`, EN `/` 1280 `ovf=6` (smoke). `php -l functions.php` sạch, `smoke.cjs` PASS (không phải do thay đổi này). Không commit git.

- `2026-12-21k`: **Footer links — during page load only the clicked link stays active (no double active).** User: *"khi tui click vào link mới thì trong lúc đang load thì link cũ vẫn active … tui muốn khi click vào link FAQ thì trong lúc load thì chỉ có 1 link FAQ được có màu active"*. Root cause (reproduced on localhost `/faq/` → click Gift Cards with navigation blocked): `footer.css` styles both `.is-active` and `[aria-current="page"]`; `footer.js` click handler removed only `.is-active` from all links and added it to the clicked one, leaving the previous page's `aria-current="page"` in the DOM — both rendered `rgb(212,175,55)` + dot opacity 1 mid-load. Fix: `assets/js/footer.js` — `handleFooterLinkClick` now calls `setSingleActiveLink( links, clicked )` which clears **both** `.is-active` and `aria-current` from every link, then sets both on the clicked link; server-rendered `aria-current` is remembered (`serverActiveLink`) and restored on `pageshow` when `event.persisted` (bfcache); `load` listener still re-syncs from `aria-current`. No CSS/markup changes. `DG_VERSION` → `1.20.20`. Verified localhost: mid-load styled links = **1** (About Us: `.is-active` + `aria-current=page`), `is-active` count 1, `aria-current=page` count 1; keyboard Enter activation same; real navigation `/faq/` → About Us → `/our-story/` shows exactly one active (`About Us|page`); reduced-motion mid-load instant single active (`transition 0s`); no-JS server render still one `aria-current="page"` (FAQ); bfcache persisted restore returns original `FAQ|page`; 0 pageerrors on 4 routes; `node --check footer.js` + `php -l functions.php` clean; localhost serves `footer.js?ver=1.20.20`. Not committed.

- `2026-12-21j`: **Footer link dot colour → `#D4AF37` (`--gold-400`) per user request.** User: *"tốt lắm nhưng màu dot cũng là màu #D4AF37"*. Change: `style.css :root` `--footer-link-dot-color: var(--gold-600)` → `var(--gold-400)` (`#D4AF37`), comment block updated; `DG_VERSION` → `1.20.19`. No selector/markup/timing change. Verified on localhost: `::before` computed `background-color: rgb(212, 175, 55)` at active + hover states, dot still 5×5px, `footer.css?ver=1.20.19` served. `php -l functions.php` clean. Not committed.

- `2026-12-21i`: **Footer active + hover colour → `#D4AF37` (`--gold-400`) per user request.** User: *"tốt lắm nhưng tui muốn màu active sẽ là màu #D4AF37"*. Change: `style.css :root` `--footer-link-active-color: var(--gold-dark)` → `var(--gold-400)` (`#D4AF37`), comment block updated; `footer.css` header comment updated; `DG_VERSION` → `1.20.18`. No selector/markup/timing change. Verified on localhost (`/faq/`, `/our-story/` @1280): active + hover computed `color: rgb(212, 175, 55)` = `#D4AF37`, weight 600, `translateX(4px)`, dot 5×5 `rgb(166,124,30)` opacity 1, `footer.css?ver=1.20.18` served. **Known trade-off (measured, not fixed):** `#D4AF37` on the pastel footer gradient samples **1.45–1.56:1** contrast (sampled bg `rgb(230,216,231)` … `rgb(226,212,203)`) — below WCAG AA 4.5:1 (the previous `#735c00` was 4.64–4.95:1). Active state stays distinguishable via weight 600 + 4px nudge + 5px dot. Screenshots: `tmp-resp/footer-active-styles/d4af37-faq-1280.png`, `d4af37-hover-1280.png`. `php -l functions.php` clean. Not committed.

- `2026-12-21h`: **Footer links (Customer Care / Company / Legal) — active + hover dùng Style #6 "Nudge Right + Gold Dot" (chọn từ trang demo 10 kiểu).** Yêu cầu: "làm khi active và hover cho các thẻ `<li>` nhưng trước khi làm… tạo cho tui 1 trang demo với 10 kiểu phong cách khác nhau để tui lựa chọn" → tạo `tmp-resp/footer-active-styles/index.html` (10 kiểu trên nền gradient footer thật, click để active, hover/Tab để xem motion) → user chọn *"tui chọn số 6"*: chữ nhích phải 4px với easing spring khi hover/active + chấm vàng 5px nảy vào ở bên trái. Đo trước khi sửa (localhost, `/faq/` @1280): link rộng 192px, `padding-left: 0`, active cũ dùng `--color-accent-alt` (#c9a24b) — contrast chỉ **1.73–1.85:1** trên nền pastel footer (chưa đạt AA); `--gold-dark` (#735c00) đạt **4.64–4.95:1** (AA cho text 14px thường; active weight 600 còn cao hơn). Sửa — (1) `style.css :root` thêm 30 token scoped `--footer-link-*` (màu, dot size/left/rest/active scale, padding 1.15rem, nudge 4px, easing `cubic-bezier(0.34, 1.56, 0.64, 1)`, durations 0.3/0.38/0.25/0.4s, transition tổng; + 3 token font-size DE cho narrow/mid/tablet). (2) `assets/css/footer.css` §FOOTER LINK STATES: base `.dg-footer-link` → `display: inline-flex; align-items: center; padding-left: var(--footer-link-padding-left); color: var(--footer-link-color); white-space: nowrap; transition: var(--footer-link-transition);` (padding giữ sẵn chỗ cho chấm → không xê dịch chữ, không wrap lại trong cột 192px); `.dg-footer-link::before` chấm 5px `border-radius: 50%` tại `left: 0.35rem; top: 50%`, rest `opacity: 0; translate(-4px, -50%) scale(0.4)`; active selector phủ cả `.is-active` (footer.js) lẫn `[aria-current="page"]` (server-rendered, sống cả khi không có JS) → gold-dark, 600, `translateX(4px)`, chấm hiện; `:focus-visible` cùng trạng thái (bàn phím); hover đặt trong `@media (hover: hover) and (pointer: fine)` (§RESPONSIVE, sau block max-width 767.98px) để touch tap không dính hover; `prefers-reduced-motion: reduce` chốt cuối file → `transition: none` cho `.dg-footer-link`, `::before` và social link (hover/focus vẫn đạt trạng thái cuối ngay lập tức); comment cũ ở vị trí cũ trỏ tới §RESPONSIVE. (3) Thêm 3 block CSS `html:lang(de)` giữa `768–1023px`, `1024–1099px`, `1100–1279px`: nhãn Đức dài hơn (Nutzungsbedingungen 154.1px @600 + 18.4px pad = 172.5px > cột 149.3px @1024) nên hạ `font-size` còn 12.5px (768–1023 & 1100–1279) / 11.5px (1024–1099) — **EN không đổi 14px** ở mọi width. `DG_VERSION` → `1.20.17` (đã xác nhận localhost serve `footer.css?ver=1.20.17`). Kiểm chứng localhost (`tmp-resp/lib/target.cjs`, không đụng host thật): active đúng 1 link trên `/faq/` (FAQ), `/our-story/` (About Us), EN+DE, computed `color rgb(115,92,0)`, `font-weight 600`, `transform matrix(1,0,0,1,4,0)`, `::before` 5×5 opacity 1, ring `2px solid rgb(115,92,0)`; hover trên FAQ (không active) → rAF log thực có motion spring (`0.76px → 3.67px → 4.39px overshoot → 4.0px` settle), rời chuột về `none` / opacity 0; hover trên link active giữ nguyên `4px`; keyboard `:focus-visible` (Tab/Shift+Tab thật) → gold-dark + nudge + chấm hiện; no-JS → `[aria-current="page"]` vẫn styled (FAQ: gold-dark/600/nudge/dot); reduced-motion → `transition: none`, hover vẫn tới trạng thái cuối tức thời; touch context (`hover: none`, 390px) → hover không latch, active vẫn hiển thị, `docOverflow 0`; quét 15 width × EN/DE (320→1440): **0 wrap, 0 tràn cột, 0 collision giữa 3 cột**, active nằm gọn trong cột (DE @1024 còn dư 4.4px ở 11.5px; EN @1024 còn dư 3.3px); `postcss` parse 2 file OK, 0 prelude `@media` trùng (`footer.css` 6 block), `{`/`}` cân (footer 22/22, style 22/22), CRLF giữ nguyên (0 bare LF), `php -l functions.php` + `footer-main.php` + `node --check footer.js` sạch, `smoke.cjs` → PASS (2 loads × 6 widths, 0 outbound). **2 bug có sẵn không sửa (ngoài phạm vi):** DE 390px `ovf=1` và DE 320px `ovf=34` (từ `.dg-nav-auth-group` trong mobile menu như changelog `2026-12-17a`); `/` @1280 EN `ovf=6` (hero orbs). Không commit git.

- `2026-12-21g`: **Desktop primary nav — thêm animation nhấc chữ khi hover (option C: minimal lift).** Yêu cầu: *"khi hover vào text Home Shop Our Story Contact sẽ có chuyển động animation mượt mà"*; chốt qua `AskQuestion` = **C. Tối giản — nâng nhẹ chữ ~2px với easing spring + halo nở, không gạch chân**. Sửa: `style.css :root` thêm 4 token scoped `--nav-primary-hover-lift: -2px`, `--nav-primary-hover-lift-easing: cubic-bezier(0.34, 1.56, 0.64, 1)` (overshoot nhẹ), `--nav-primary-hover-lift-duration: 0.28s`, `--nav-primary-label-transition: color 0.15s cubic-bezier(0.4,0,0.2,1), top var(--nav-primary-hover-lift-duration) var(--nav-primary-hover-lift-easing)`; `header-nav.css §4e` thêm `.dg-nav-primary > ul > li > a > span { position: relative; top: 0; transition: var(--nav-primary-label-transition); }` (phải có `top: 0` — thiếu nó Chromium không transition `top`); `§10a` (trong `@media (hover: hover) and (pointer: fine)`) thêm `top: var(--nav-primary-hover-lift)` cho `a:hover > span`, kèm ngoại lệ `current-menu-item`/`current_page_item` → `top: 0` (mục active không nhấc khi hover); `§10k` reduced-motion thêm span vào `transition: none`; `DG_VERSION` → `1.20.16`. **2 lỗi phát sinh rồi sửa (đo, không đoán):** (1) bản đầu dùng `display: inline-block` + `transform: translateY(-2px)` → `halo-geometry.cjs` báo diff ở `de/@1024`: nhãn Đức "Unsere Geschichte" (116.83px) bị gãy thành 2 dòng, header cao thêm; chuyển sang `position: relative` + `top` (giữ `display: inline`) → **0 diff** 11 case; (2) `top` không hề transition khi hover (rAF log nhảy thẳng `0px → -2px` trong 1 frame, `getAnimations()` chỉ có `color`) vì base rule thiếu giá trị `top` tường minh — thêm `top: 0` → transition chạy thật (log rAF: `147ms:0px → 178ms:-0.51 → 311ms:-2.19` overshoot → `444ms:-2px` settle). Kiểm chứng localhost: hover mục thường `top: -2px`, active hover `top: 0px`, rời chuột `top: 0px`, reduced-motion `transitionDuration: 0s` và hover vẫn tới `top: -2px`; `halo-geometry.cjs` → **0 diff** 11 case; `verify-halo.cjs` → **ALL PASS 147/147**; `smoke.cjs` → PASS; `{`/`}` cân (219/219, 22/22), CRLF nguyên vẹn, `php -l` sạch. Spec: `docs/superpowers/specs/2026-12-21-nav-hover-lift-design.md`, plan: `docs/superpowers/plans/2026-12-21-nav-hover-lift.md`. Không commit git.

- `2026-12-21f`: **Desktop primary nav "Halo Glow" — giảm chiều rộng thật rõ (66% → 58%) sau khi user báo 70→66% "vẫn chưa giảm".** Chẩn đoán (systematic-debugging, đo trên localhost `ver=1.20.15`): token 66% đã được serve đúng (`getComputedStyle` trả `radial-gradient(66% 24.8px, …)`, `--nav-primary-halo-radius-x: 66%`) — không phải cache hay deploy sai; nhưng gradient kết thúc ở `transparent 75%` nên 25% ngoài cùng của `::before` trong suốt → giảm radius-x 4 điểm % chỉ bớt ~4–6px bloom nhìn thấy (Shop 78→74px, Our Story 109→103px), dưới ngưỡng cảm nhận. Sửa: `style.css :root` `--nav-primary-halo-radius-x: 66% → 58%` (giữ nguyên `--nav-primary-halo-size-x: 1.55rem`, `--nav-primary-halo-radius-y: 1.55rem`); `header-nav.css §4e` cập nhật comment 58% + "~10–12px visible bloom"; `DG_VERSION` → `1.20.15`. Kiểm chứng localhost @1280 EN (active, thresh ≥15): **Our Story 94px** (`7.7 / 6.9`, trước 103px), **Shop 66px** (`12.0 / 10.6`, trước 74px), **Home 71px** (`10.5 / 9.4`, trước 79px), **Contact 84px** (`9.9 / 8.3`, trước 93px); `glowH` `31–32px` (cao không đổi); `halo-geometry.cjs` 11 case → **0 diff**; `verify-halo.cjs` → **147/147 PASS** (1 lần flake `matrix(0.99982…)` do timing transition, chạy lại PASS); `smoke.cjs` → PASS; `{`/`}` cân (218/218, 22/22), CRLF giữ nguyên (0 bare LF), `php -l` sạch. Không commit git.

- `2026-12-21e`: **Desktop primary nav "Halo Glow" — giảm chiều rộng halo thêm một chút cho cả 4 mục.** Yêu cầu: *"giảm chiều rộng thêm một chút nữa"*. Sửa: `style.css :root` `--nav-primary-halo-radius-x: 70% → 66%`; `header-nav.css §4e` comment cập nhật 66%; `DG_VERSION` → `1.20.14`. Kiểm chứng localhost @1280 EN (bloom nhìn thấy, active): **Our Story 103px** (ló `12.7 / 10.9`, trước 109px), **Shop 74px** (`16.0 / 14.6`, trước 78px), **Home 79px** (`14.5 / 13.4`, trước 85px), **Contact 93px** (`13.9 / 13.3`, trước 97px); hover `Our Story 79px`, `Shop 78px`, `Home 72px`, `Contact 79px`; `glowH` `31–32px` (cao không đổi); `halo-geometry.cjs` 11 case → **0 diff**; `verify-halo.cjs` → **ALL PASS 147/147**; `smoke.cjs` → PASS; `{`/`}` cân (218/218, 22/22), `php -l` sạch. Không commit git.

- `2026-12-21d`: **Desktop primary nav "Halo Glow" — thu hẹp chiều rộng halo cho cả 4 mục (Home, Shop, Our Story, Contact).** Yêu cầu: *"tốt lắm nhưng tui muốn bạn hãy làm chiều rộng nhỏ một chút cho cả Home, Shop, contact, ourstory"*. Sửa: `style.css :root` `--nav-primary-halo-radius-x: 74% → 70%` (bán kính ngang theo % bề rộng `::before`); `header-nav.css §4e` comment cập nhật 70%; `DG_VERSION` → `1.20.13`. Kiểm chứng localhost @1280 EN (bloom nhìn thấy, active): **Our Story 109px** (ló `15.7 / 13.9`, trước 115px), **Shop 78px** (`18.0 / 16.6`, trước 83px), **Home 85px** (`17.5 / 16.4`, trước 89px), **Contact 97px** (`15.9 / 15.3`, trước 104px); hover `Our Story 83px`, `Shop 82px`, `Home 75px`, `Contact 83px`; `glowH` `31–32px` (cao không đổi); `halo-geometry.cjs` 11 case → **0 diff**; `verify-halo.cjs` → **ALL PASS 147/147**; `smoke.cjs` → PASS; `{`/`}` cân (218/218, 22/22), `php -l` sạch. Không commit git.

- `2026-12-21c`: **Desktop primary nav "Halo Glow" — chiều rộng halo đồng đều cho cả nhãn dài (`Our Story`).** Yêu cầu: *"trong hình là kết quả sau khi bạn làm thì mặc dù Home, Shop, contact đã rộng nhưng ourstory thì chưa rộng"*. Root cause (đo trước khi sửa, @1280 EN 4 trang): `--nav-primary-halo-radius-x: 3.75rem` là bán kính px cố định, còn `::before` rộng theo nhãn (Our Story `127.95px` vs Shop `91.9px`); phần bloom nhìn thấy (delta ≥ 15) của Our Story chỉ ló ra `-2.7px` bên trái / `-0.9px` bên phải (84px tổng, trông như ôm sát chữ), còn Shop ló `15.0px` / `13.6px` (72px). Sửa: `style.css :root` đổi `--nav-primary-halo-radius-x: 3.75rem → 74%` (bán kính phần trăm theo bề rộng `::before`, nên nhãn dài/nhãn ngắn ló ra như nhau); `DG_VERSION` → `1.20.12`. Kiểm chứng @1280 EN: bloom nhìn thấy active **Our Story 115px** (ló trái/phải `17.7 / 17.9px`, trước `-2.7 / -0.9`), **Shop 83px** (`21.0 / 18.6`), **Home 89px** (`19.5 / 18.4`), **Contact 104px** (`19.9 / 18.3`); hover `Our Story 89px`, `Shop 86px`, `Home 79px`, `Contact 89px`; `glowH` `31–32px` (cao không đổi); `halo-geometry.cjs` → **0 diff**; `verify-halo.cjs` → **ALL PASS 147/147**; `smoke.cjs` → PASS; `{`/`}` cân, `php -l` sạch. Không commit git.

- `2026-12-21b`: **Desktop primary nav "Halo Glow" — áp dụng cho cả active và hover: halo rộng `1.55rem`, cao giữ nguyên.** Yêu cầu: *"hình như bạn chỉ mới làm hover chứ chưa làm active nên bạn hãy làm cả hai là 1.55rem"*. Root cause (đo trước khi sửa, `q-on` vs `q-off` @1280 EN `/shop/`): active halo vẫn `61×35px` với `--nav-primary-halo-size-x: 1.35rem` vì `radial-gradient(closest-side, …)` bị giới hạn theo cạnh ngắn hơn (dọc); tăng inset ngang không nới bloom. Sửa: `style.css :root` đổi `--nav-primary-halo-size-x: 1.35rem → 1.55rem` (dùng chung inset cho cả active và hover), thêm `--nav-primary-halo-radius-x: 3.75rem`, `--nav-primary-halo-radius-y: 1.55rem`; `header-nav.css §4e` `::before` đổi `background` sang `radial-gradient(ellipse var(--nav-primary-halo-radius-x) var(--nav-primary-halo-radius-y) at center, var(--nav-primary-halo-color), transparent 75%)`; comment block cập nhật. `DG_VERSION` → `1.20.11`. Kiểm chứng localhost (@1280 EN `/shop/`): bloom thực đo **active `84×35px`** (trước `61×35px` — rộng +23px, cao y hệt 35px), **hover `83×35px`**; computed css cả 2 trạng thái: `radial-gradient(60px 24.8px, …)`, `inset: [-14.4px, -24.8px, -14.4px, -24.8px]`, active `opacity 1`, hover `opacity 1, scale 1`; `halo-geometry.cjs` 11 case → **0 diff**; `verify-halo.cjs` → **ALL PASS 147/147**; `smoke.cjs` → PASS; `{`/`}` cân (218/218, 22/22), `php -l functions.php` sạch. Không commit git.

- `2026-12-21a`: **Desktop primary nav "Halo Glow" — phóng to halo + text-shadow cho khớp demo #3.** Yêu cầu: *"trong hình là kết quả sau khi bạn làm thì hiệu ứng đổ bóng còn nhỏ nên tui muốn bạn làm hiệu ứng đổ bóng sẽ to giống như demo … không tự động commit git"*. Root cause (đo pixel, không đoán — `tmp-resp/nav-active-styles/measure-glow.cjs`, diff ảnh halo-on vs halo-off): demo #3 `.s3 a` có `padding: .5rem .9rem` nên khung `::before` rộng 64×38.8px, `inset: -.4rem -.7rem` → halo 86.5×51.6px; theme `.dg-nav-primary > ul > li > a` không có padding (42.3×21px), token cũ `--nav-primary-halo-size: 0.38em` (6.08px mọi phía) → halo chỉ 54.5×33.2px, `changedPx 1062 / avgDelta 16.9` so với demo `1707 / 30.2` và `maxDelta 52` vs `86`. Sửa: `style.css :root` đổi token scoped `--nav-primary-halo-size: 0.38em → 0.9rem` (dọc), thêm `--nav-primary-halo-size-x: 1.35rem` (ngang — bù padding ngang demo mà link theme không có), `--nav-primary-halo-color` alpha `0.38 → 0.42` (bằng demo), `--nav-primary-active-text-shadow` alpha `0.55 → 0.6` (bằng demo); `header-nav.css §4e` `::before` dùng `inset: calc(-1 * var(--nav-primary-halo-size)) calc(-1 * var(--nav-primary-halo-size-x))`, comment block ghi rõ số đo. Không đổi markup/PHP/selector/timing. Kiểm chứng trên localhost: `measure-glow.cjs` (label Shop active @1280) → box **61×35px** (demo Shop **61×36px**), `changedPx 1630`, `avgDelta 30.4` (demo **30.2**), `maxDelta 85` (demo **86**); `halo-geometry.cjs` 11 case (`/`, `/shop/`, DE `/` × 1024/1100/1279/1280/1440) → **0 diff** so với baseline trước khi sửa (không xê dịch layout/hàng nav/header); `verify-halo.cjs` → **ALL PASS 147/147** (4 route: active gold-dark, weight 600, halo opacity 1 scale 1, hover bloom, resting ẩn, overflow 640/768/1024/1280 không đổi, reduced-motion transition none + halo vẫn hiện); DE 1024 — halo "Startseite" rộng 122.5px, **0px chồng** lên label kế bên (cách 2.5px), EN 4 route mọi halo **cách label kế bên 2.4–2.5px**, `docOverflow 0`; ancestor chain tới `body` đều `overflow: visible` (halo không bị cắt); `php -l functions.php` sạch, `{`/`}` cân (header-nav 218/218, style 22/22); `smoke.cjs` → **PASS 2 loads × 6 widths, 0 outbound requests**. **2 bug có sẵn không sửa (ngoài phạm vi):** DE 1024 trang chủ tràn ngang 42–43px (đo `docW 1067` vs `clientW 1024`; halo `Startseite` nằm trong header `290.6→413` nên không phải nguyên nhân — từ `.dg-nav-auth-group`/mobile menu như changelog trước); `/` @1280 `ovf=6` do hero orbs. `DG_VERSION` → `1.20.09`. Không commit git.

- `2026-12-17d`: **Desktop primary nav — item currently open gets the gold active colour, same as Home.** Yêu cầu: *"tui muốn ở desktop khi click vào các `<li>` thì sẽ có màu active giống Home … đúng chuẩn như coder chuyên nghiệp đang làm cho dự án doanh nghiệp lớn WordPress thực tế … không tự động commit git"*. Root causes (measured, not assumed): (1) `inc/helpers/ui-components.php` gated `nav_menu_css_class` + `nav_menu_link_attributes` with `dg_mobile_menu_is_drawer()` — which requires `dg-mobile-menu__list` in `menu_class`; the desktop menu uses `flex gap-6 items-center`, so it never received `current-menu-item` or `aria-current`. WP core's own `custom` URL match failed too, because the theme appends `?dg_lang=<locale>` to every nav link and the local install stores menu URLs with an `index.php/` prefix (`<home>/index.php/shop/`), while `$wp->request` is `shop`. (2) `assets/css/main.css:844` had a stray double semicolon on `color: var(--color-accent-alt);;`. Fix — new `dg_primary_menu_is_current_scope( $args, $depth )` (`theme_location === 'primary'` and `depth === 0`) gates the shared current-item filters (`dg_nav_menu_current_classes()` / `dg_nav_menu_current_link_attributes()`, renamed from the drawer-scoped names since they now serve both desktop and drawer); drawer-only filters (`dg_mobile_menu_item_icon_classes`, `dg_inject_mobile_menu_items`) stay under `dg_mobile_menu_is_drawer()`. Path resolution hardened with `dg_nav_menu_home_path()` + `dg_nav_menu_normalise_path()`: strip the home subdirectory (root install → no-op) and an optional `index.php/` prefix before comparing against `dg_nav_menu_current_path()`, so desktop and drawer match identically with `?dg_lang=en`, `?i=1`, and `/page/N/`. No markup/PHP template change, no new CSS rule — the desktop active rule `.glass-nav ul li.current-menu-item > a span { color: var(--color-accent-alt); }` already existed. Verification: `php -l` clean; `tmp-resp/header-nav-active/test-current-item.php` extended for desktop → **22/22 PASS on each of `/`, `/shop/`, `/our-story/page/2`, `/contact`** (drawer + desktop: exactly one active item, `aria-current=page`, `post_type` items untouched, other `theme_location` untouched, depth 1 untouched); `tmp-resp/header-nav-active/verify-all.cjs` on localhost → **40/40 PASS** (1280px, 4 routes): exactly one active `<li>`, `aria-current="page"`, computed label color `rgb(201, 162, 75)` (`--color-accent-alt`, same as Home), resting labels `rgb(28, 27, 27)`; mobile drawer retains exactly one `current-menu-item` + `aria-current=page`; `tmp-resp/lib/smoke.cjs` → **PASS 2 loads × 6 widths, 0 outbound requests**. `DG_VERSION` → `1.20.08`. Không commit git.

- `2026-12-17b`: **Bôi đen được mọi text & con số toàn site — bỏ blanket `user-select: none`.** Yêu cầu: *"tui muốn tất cả text con số dù có ở trong button, thẻ,… đều được bôi đen … chuẩn coder chuyên nghiệp dự án doanh nghiệp lớn WordPress thực tế … không tự động commit git"*; chốt qua `AskQuestion` = **A. bỏ hết blanket `none`**. Root cause: `assets/css/main.css` có một rule `user-select: none` trùm `button, a, label, [role=button], [role=tab], [role=menuitem], .dg-hc-faq-trigger, .dg-hc-faq-icon, .dg-tab, .dg-btn, .dg-filter-btn, .dg-nav-link, .dg-menu-item` → giá, tổng đơn, nhãn nav, nhãn nút đều không copy được. Sửa: `main.css` thay bằng `html, body { user-select: text }` + comment ghi rõ hợp đồng (không blanket `none`; opt-out cục bộ phải có lý do); gỡ `user-select: none` ở `account.css` (`.dg-account-pagination__ellipsis`, `.dg-account__content[aria-busy]`), `login.css` (`.dg-account-checkbox`), `shop.css` (`.dg-page-ellipsis`), `wishlist.css` (`.dg-wishlist-toolbar__select-all`), `thankyou.css` (`.dg-bacs-qr__details > summary`). Giữ `none` đúng 3 loại: sở hữu pointer gesture (`.dg-dob-wheel__col`, `.dg-avatar-editor__preview` — thêm explicit `-webkit-`), trang trí (`.dg-account-auth__corner-flourish`), không chứa text (`.dg-zoom-modal__image`). **Phát hiện quan trọng, ghi thành quy ước mới §8f:** (i) `pointer-events: none` **không** cản selection — pill trang active "1" và nhãn "Prev" disabled vẫn bôi đen được, đừng "sửa" chúng; (ii) drag **không bắt đầu được** bên trong `<button>`/`<a href>` — thử **12 biến thể** (`user-select: all|contain|text`, `-webkit-user-drag: none`, `draggable="false"`, `appearance: none`, `all: unset`, wrap `<span>`, `role="button"` trên `<div>`, `tabindex`) đều fail → là hành vi UA cố định, **không phải thiếu CSS**; vẫn chạm được bằng double-click / triple-click / `Ctrl+A` / drag từ ngoài quét qua; (iii) `<input type="number">` Chrome trả `selectionStart = null` → phải kiểm bằng **pixel diff**, không dùng `getSelection()`. Kiểm chứng (localhost, `tmp-resp/text-selection/`): `audit.cjs` quét **630 text node** visible trên 6 trang (`/`, `/shop/`, `/product/blushbloome-petal-blush/`, `/cart/`, `/my-account/`, `/help-center/`) → **0 node không chọn được** (1 decorative whitelisted), **8/8** con số mục tiêu chọn được, **0 layout regression**; `verify-strict.cjs` chứng minh selection **thực sự chứa** text mục tiêu (harness cũ `verify-final.cjs` pass giả vì quét trúng H1 phía trên); harness phải cài capture-phase `click → preventDefault()` qua `addInitScript` để double-click nút AJAX không điều hướng giết execution context, rồi chạy lại **không guard** để xác nhận interaction còn nguyên; `css-check.cjs` + `smoke.cjs` (10/10 trang, 0 request ra ngoài) + `wc-off.cjs` + `shots.cjs` PASS. **2 bug có sẵn, không sửa (ngoài phạm vi):** tab Reviews single product in sai `"Reviews (1.780.0341,8M)"`; tràn ngang DE 1024px (`ovf=43`) và 1280px (`ovf=6`) từ `.dg-mobile-menu` + hero orbs. `DG_VERSION` → `1.20.07`. Không commit git.

- `2026-12-17a`: **Single product — badge "shipping / trial / checkout" rơi xuống dòng ở bản Đức.** Yêu cầu: *"hình 1 là ở ngôn ngữ tiếng Anh, hình 2 là ở ngôn ngữ DE … đang có 1 element xuống dòng làm cho giao diện xấu… không tự động commit git"*; chốt hướng bằng `AskQuestion` = **giữ 1 hàng 3 badge, hạ font-size/gap riêng cho từng band gãy**. Đo trước khi sửa (**localhost** qua `tmp-resp/lib/target.cjs`, 1 load/ngôn ngữ + `setViewportSize` 22 mốc — đúng §F.1/§F.3): DE gãy ở **3 dải** — `1024px` (cần 455px / cột 416px), `1100–1199px` (489 / 454), `≥1280px` (594 / 544) → `Sichere Kasse` rơi hàng riêng. Root cause: `#product-info .dg-product-trust` là `flex-wrap: wrap` với font-size/gap cố định tuning cho chuỗi **tiếng Anh**; nhãn Đức dài hơn ~25%. EN chỉ dư **5–6px** ở 1024 và ≥1280 → layout vốn mong manh. Không đoán số: bisect font lớn nhất còn vừa rồi đo số px dư từng ứng viên. Sửa: `style.css :root` thêm **11 token scoped** `--product-trust-*-de-{narrow,mid,wide}` (kèm comment nêu px dư đo được + giới hạn headroom); `assets/css/single-product.css` §RESPONSIVE thêm 3 khối `html:lang(de)` — `1024–1099px` (10px/4px/14px/3px), **dải mới** `1100px <= width < 1280px` (11px/6px/14px/3px, trước đây gãy mà không ai để ý), `min-width: 1280px` (13px/8px/16px). Dùng `html:lang(de)` theo tiền lệ sẵn có (`home.css`, `shop.css`, `header-nav.css`). Không sửa markup/PHP/`flex-wrap`. Kiểm chứng **RED→GREEN**: DE 2 hàng ở 8 mốc → **1 hàng mọi mốc ≥640px, 0 nhãn xuống dòng, `docOverflow 0`**; EN so với baseline lấy từ **`HEAD`** (chặn request CSS, trả `git show HEAD:…`) → **22/22 UNCHANGED**. Stress số tiền: `123,45 €` vẫn đạt (10.1px free @1024), `1.234,56 €` còn 1.3px, 5 chữ số gãy — đã ghi vào comment. `postcss` parse OK, 0 prelude `@media` trùng, smoke **10/10 trang, 0 request ra ngoài**. **2 bug có sẵn, không sửa (chứng minh bằng `git stash`):** DE 320px tràn 34px và DE 1024px trang chủ tràn 43px đều do `.dg-nav-auth-group` trong menu mobile, không phải trust badge. `DG_VERSION` → `1.20.06`.

- `2026-12-16b`: **Thêm §F "Kiểm chứng thay đổi — CHỈ TRÊN LOCAL" để chống suspend host thật.** Yêu cầu: *"bạn hãy thêm rule local vào CLAUDE.md để tránh bị chặn suspend"*. Bối cảnh: `dragonglow.freehosting.dev` vừa bị InfinityFree suspend (*"reaching server limits or similar"*) — xác minh lại ngày 2026-12-16 bằng Playwright trên browser thật: HTTP 200 trả 853 byte chỉ là JS challenge `aes.js`, sau challenge là trang **"Domain Suspended"**. Nguyên nhân đo được từ chính repo, không phải cảm tính: **345 file** trong `tmp-resp/` hard-code `dragonglow.freehosting.dev` (**414 occurrence**), **127 chỗ** có cache buster `cb=${Date.now()}`, **31 chỗ** bọc `Promise.all` bắn request song song, tổng **486** lệnh `goto` trên **522** harness script — shared hosting giới hạn ~20 entry process đồng thời nên một lượt sweep vượt ngưỡng ngay. Sửa: (1) §F viết lại thành **F.0→F.6** — F.0 nêu sự cố + bảng số liệu, F.1 ba luật cứng (target luôn localhost / không bao giờ `DG_BASE` trỏ host thật / không gỡ biện pháp bảo vệ trong `target.cjs`), F.2 quy trình chuẩn 3 lệnh, F.3 dạy `sweepWidths()` (resize tại chỗ = 1 request) thay vì loop `goto` (7 request), F.4 checklist 5 mục, F.5 ngoại lệ "buộc phải kiểm host thật", F.6 giữ nguyên nội dung verify cũ. (2) §A Hard Constraints thêm 1 dòng trỏ §F.0. (3) §C thêm **C.0 "Bước 0 — bật local trước khi làm bất cứ gì"**. Kiểm chứng rule **có hiệu lực, không chỉ là văn bản**: harness xấu giả lập (`goto` + `freehosting.dev` + `cb=`) → checklist bắt được; `target.cjs` default trả `http://localhost/wordpress-6.8.3-vi/wordpress`; đặt `DG_BASE` thành host thật → phát hiện được `isLiveHost: true`. **Lỗ hổng còn lại đã biết:** `target.cjs` chỉ *đọc* `DG_BASE`, không tự abort khi trỏ live — F.1 bù bằng bước kiểm trước khi chạy vì file harness cũ chưa import lib này. Encoding: file vốn có sẵn UTF-8 BOM trong `HEAD` (102.152 bytes) nên bản sửa giữ nguyên BOM, không gây drift; `{`/backtick fences cân bằng (46 = chẵn). Chưa commit git.

- `2026-12-16a`: **Sửa 16 guard WooCommerce + bug `header()` gây PHP warning.** Yêu cầu: *"sửa 27 guard đó"*, rồi chọn sửa bug `header()`. **Phần 1 — 16 guard:** audit tìm 27 hàm gọi WC function không guard trong `inc/`; kiểm từng chỗ thay vì sửa mù → **11 là false positive** (caller đã guard `function_exists( 'wc_get_order' )`, hook `woocommerce_*` không tồn tại khi plugin tắt, hoặc đã có `class_exists( 'WC_Customer' )`/`function_exists( 'WC' )`; riêng 9 hàm nhận type hint `WC_Order`/`WC_Product`/`WC_Customer` thì guard trong thân **vô nghĩa** vì PHP ném `TypeError` ở ranh giới gọi hàm trước khi vào thân). Sửa 16 hàm / 6 file: `cart-selection.php` (5), `buy-now.php` (6), `account/login-route.php`, `account/register-route.php`, `account/routing.php`, `account/social-login/routing.php`, `checkout-locale.php` — tất cả là hook chạy **mọi request** (`template_redirect`, `wp_enqueue_scripts`, `body_class`) nên WC tắt là **10/10 trang HTTP 500**. Riêng `dg_breadcrumb()` xử lý khác: guard `return` sẽ làm mất breadcrumb ở mọi trang WordPress-native, nên gate từng nhánh WC bằng biến `$wc_active` để `is_page()` vẫn chạy. **Phần 2 — bug `header()`:** log chỉ đúng `header-nav.php:14`, `header()` gọi trong template part (render sau `wp_head()`) → `Cannot modify header information`. Truy `git log -S` ra commit `b689727` (23/10/2026) thêm 3 dòng đó. Đo 5 lần/trang mới tách được biến thật: `/cart/` + `/checkout/` = **3,3,3,3,3** warning (WC gọi `nocache_headers()` qua `wp_headers` → buffer flush sớm), các trang khác **0,0,0,0,0** (lần đo đầu `/shop/` ra 3 rồi 0 → race, phải đo lặp). Sửa: chuyển 3 lệnh sang `dg_send_nocache_headers()` gắn `send_headers` trong `inc/enqueue.php`. Kiểm chứng **RED→GREEN**: warning 30→**0** (6 trang × 5 lần), header vẫn đúng trên **mọi** trang kể cả 404 (trước đây 404 không có); 10 trang × 3 vòng WC bật = **0 fatal, 0 dòng log mới**; WC tắt = **10/10 trang 200** (trước 10/10 = 500). Auth routes với WC bật: `/my-account/` → `/login/`, `lost-password` → `/login/?auth=forgot-password`, `/register/` giữ nguyên, `hideChrome=true` cả 3 (chứng minh guard không chặn nhầm). **2 bug có sẵn phát hiện thêm, không sửa (ngoài phạm vi):** (i) `dg_breadcrumb()` là dead code, không được gọi ở đâu; (ii) `/cart/` hiện Subtotal `$0.00` — đã chứng minh bằng `git stash` rằng bỏ hết thay đổi vẫn `$0.00` nên không phải do guard. `DG_VERSION` → `1.20.04`. Chưa commit git.

- `2026-12-13b`: **Dải hoá toàn bộ breakpoint `1024px` thành dải laptop `1024–1279px` trên 15 file CSS + thêm quy ước §8e vào `CLAUDE.md`.** Yêu cầu: *"bạn hãy làm ở từng file css là ở những breakpoint 1024px thì chuyển thành Dải 1024–1279px … chuẩn như coder chuyên nghiệp đang làm cho dự án doanh nghiệp lớn WordPress thực tế … không tự động commit git"*, chốt qua `AskQuestion` hướng **A** (dải hoá **và** re-declare tầng `≥1280px` để desktop không sập). Phạm vi: **21 block `@media (min-width: 1024px)`** (accessibility-statement, account ×2, cart, cookie-policy ×2, faq, gift-cards, header-nav, home ×3, login, privacy-policy, register, shipping-returns, sustainability, terms-of-service, wishlist) + **3 block `@media (width: 1024px)`** (hack 1 điểm ảnh: `home.css`, `cart.css`, `header-nav.css`). Sửa **thủ công từng file** bằng `Read`/`StrReplace` — không script biến đổi. Nguyên tắc: mỗi block `min-width: 1024px` → dải `(min-width: 1024px) and (max-width: 1279px)` **giữ nguyên vị trí cascade cũ** (ở `account.css`/`cart.css` các block `max-width: 1279/1024/1023` đang thắng trong vùng chồng lấn 1024–1279 — dời xuống nhóm bounded sẽ lật ngược precedence) + block `(min-width: 1280px)` re-declare **y nguyên** ngay sau. Rule **tinh chỉnh hẹp** (chữ Đức co lại, sticker/CTA/stats compact, hero frame laptop) vào block laptop và **không** chép sang desktop — trước đây chúng nằm trong `width: 1024px`, chưa bao giờ áp cho desktop. 3 block `width: 1024px` **gộp vào** block dải sẵn có của cùng file (§8d), rule cũ xếp cuối để giữ thứ tự thắng. 2 file phát sinh prelude trùng đã gộp: `account.css` (block bounded `1024–1279px` của detail-grid + sidebar → 1 block), `cookie-policy.css` (block bảng cookie laptop → gộp vào block dải). **Cạm bẫy đã sửa**: (i) `cart.css` block `min-width: 1280px` **dựa vào** `padding-inline` gutter khai báo ở block 1024px → phải chép gutter sang tầng desktop, không thì desktop mất gutter; (ii) lần đầu ở `home.css` tôi xoá block layout 1024px mà chỉ để lại bản 1280px → 1024–1279px rơi về layout mobile, phát hiện khi đọc lại và đã chèn đủ layout vào block dải. Kiểm chứng **bằng phân tích CSS** (live site timeout nên không dùng được Playwright render): `tmp-resp/bp-1024/semantic-check.cjs` parse `HEAD` vs working tree bằng `postcss` + đánh giá `matchMedia` từng prelude → **60/60 invariant PASS**: tablet `800`/`1023` **giống hệt** (kể cả thứ tự cascade), desktop `1280`/`1440` **giống hệt**, laptop `1024/1100/1279` được phép khác; `tmp-resp/bp-1024/carryover-check.cjs` → **45/45 PASS**, **1812 rule** active ở 1024px bản `HEAD` vẫn active ở **cả** 1024, 1100, 1279. `{`/`}` cân bằng 100% trên toàn bộ `assets/css/*.css`, **0 prelude trùng** ở mọi file. `php -l functions.php` sạch. Thêm **§8e "Hai tầng laptop 1024–1279px và desktop ≥1280px — KHÔNG dùng `width: 1024px`"** vào `CLAUDE.md` (3 quy tắc cứng, bảng rule nào phải chép sang desktop, cạm bẫy gutter, quy trình kiểm chứng 2 chiều) + cập nhật bảng §8d và dòng trỏ trong §8. `DG_VERSION` → `1.19.80`. Không commit git.

- `2026-12-13a`: **Gộp toàn bộ `@media` theo từng breakpoint trên 34 file CSS + thêm quy ước §8d vào `CLAUDE.md`.** Yêu cầu: "bạn gộp media query theo từng breakpoint ví dụ những code nào thuộc `@media (max-width: 639px)` thì gộp, những code nào thuộc `@media (min-width: 1024px)` thì gộp… **chứ không phải gộp `max-width: 639px` và `min-width: 1024px` vào chung**… không tự động commit git", chọn chiến lược `full` ("gộp toàn bộ về cuối file theo từng breakpoint"), và **5 lần nhấn mạnh "bạn làm tay đi đừng chạy js nữa"** → toàn bộ refactor làm bằng `Read`/`Grep`/`StrReplace`, không viết script biến đổi. Sửa: mỗi file dồn mọi block cùng prelude vào **một** block trong section `RESPONSIVE — CONSOLIDATED BREAKPOINT GROUPS`; thứ tự `min-width` tăng dần → `max-width` giảm dần → bounded range → `hover` → `prefers-reduced-motion: reduce` chốt cuối file; chỗ cũ để lại comment trỏ `→ §RESPONSIVE (end of file)`. Ví dụ quy mô: `header-nav.css` 27→11 block, `login.css` 32→14, `account.css` 68 block gom về 17, `home.css` 47→18, `wishlist.css` 18→11. **3 chỗ cố ý KHÔNG dời** (media query không tăng specificity, vị trí chính là thứ tự cascade): `search-field.css` `(hover: hover)` phải đứng **trước** `.dg-search-field:focus-within` (cùng 0,2,0) nếu không hover đè focus ring; `search-clear.css` `:hover::before` phải **trước** `:active::before`; `contact.css` `max-width: 639px` **lồng trong** `@supports (appearance: base-select)` để scope `::picker(select)`; `order-modal.css` `@keyframes dg-spin` tĩnh trong reduced-motion giữ **trước** keyframes gốc. Chuỗi cùng-hit giữ nguyên thứ tự gốc (`cart.css`: `min-1024` → `width: 1024px` → `min-1280`). Kiểm chứng: `Grep '^\s*@media'` toàn bộ `assets/css/*.css` → **0 prelude trùng** ở mọi file (kiểm cả cặp dễ lẫn `639`/`640`/`638`, `767`/`767.98`/`768`/`769`, `1023`/`1023.98`/`1024`/`width: 1024px`, `445.5`); `{`/`}` cân bằng 100% trên 34 file (vd `account.css` 604/604, `header-nav.css` 203/203, `wishlist.css` 316/316, `cart.css` 226/226); `bareLF = 0` (CRLF giữ nguyên); số newline cuối file **khớp lại đúng `HEAD`** từng file (kể cả `shop.css` 4×CRLF, `single-product.css` 3×, `register.css`/`woocommerce.css` 2×); dọn 5 dòng trống thừa phát sinh ở đuôi `shop.css`. `DG_VERSION` → `1.19.78` (một lần cho cả batch), `php -l` sạch. Thêm **§8d "Media Query — gộp mỗi breakpoint thành MỘT block trong §RESPONSIVE"** vào `CLAUDE.md` (bảng prelude gộp được / không bao giờ gộp, thứ tự block, 4 ngoại lệ cascade, quy trình thủ công 6 bước, checklist 9 mục) + 1 dòng trỏ trong §8. Không commit git.

- `2026-12-10c`: **Gom 3 bản empty-state thành 1 component dùng chung `dg-search-empty` cho 6 trang** — FAQ, Help Center, Terms, Cookie, Privacy, Accessibility. Yêu cầu: *"tạo component dùng chung CSS + JS cho card empty đó… chuẩn coder chuyên nghiệp dự án doanh nghiệp lớn, không tự động commit git"*. Chốt qua `AskQuestion`: visual baseline lấy bản legal (36rem/`clamp(1.5rem,4vw,3rem)`/`--gold-800`), JS ở mức **thin** (chỉ toggle card), HC **thêm CTA**. Đo hiện trạng: FAQ 576px vs **HC 640px**, icon `rgb(113,85,9)` vs `rgb(115,92,0)`, HC không có action, và **toggle đã lệch** (FAQ `hidden = visible > 0` → query rỗng + trang 0 item hiện card sai; HC `!(hasQuery && visible===0)`; legal `!query || visible > 0`). Sửa: lib mới `assets/js/lib/search-empty.js` (classic, **không** import Motion) → `DGSearchEmpty.toggle(card, {hasQuery, visible})`, một rule duy nhất; caller thiếu lib thì card giữ `hidden` (degrade "không card", không phải "luôn hiện"); `dg_render_search_empty()` gắn `data-dg-search-empty`; FAQ + HC bỏ markup inline → gọi helper; `faq.js`/`help-center.js`/`doc-filter.js` gọi lib; xoá khối card ở `faq.css` (~78 dòng) + `help-center.css` (~47 dòng, giữ rule `.dg-hc-section[hidden]`); **xoá 2 bộ token** `--faq-empty-*` (30) + `--hc-empty-*` (18) ở `style.css` (§8c); enqueue `dg-search-empty`, `dg-doc-filter` phụ thuộc nó. Kiểm chứng **RED→GREEN**: harness render FAQ/HC **qua template thật** + chạy **nguyên văn ES module** với Motion stub → baseline `shared: 0 ✗`; sau: `check-shared.cjs` **231/231** (2 trang × 7 viewport 320→1440: 1 card, 0 legacy, 576px cap, nghỉ ẩn/0 kết quả hiện/xoá ẩn, tap 47px, `docOverflow 0`, parity từng viewport), `check-edge.cjs` **12/12** (query rỗng, **thiếu lib → ẩn + không pageerror**, khớp → ẩn, reduced-motion), `check-hc-sections.cjs` **7/7** (section ẩn, card không bị ancestor `hidden` nuốt). Hồi quy legal: `verify.cjs` **846/846**, `check-toc-group.cjs` **192/192**, copy/gmail suites PASS, a11y-edge **6/6**. **Lỗi chỉ lộ trên live** (harness không dựng `.dg-hc-wrap`): HC card **341px** ở 1442px vì là **flex item** trong `.dg-hc-wrap` (`display: flex; column`) + `margin-inline: auto` → co về fit-content; sửa `width: 100%` trên `.dg-search-empty` → live **576px** desktop, 454px trong 494px wrap mobile. Đo live (`ver=1.19.69`): FAQ & HC `shared: true / legacy: 0`, toggle đúng, HC `Contact our team`, 5 section → 0 khi 0 kết quả. `php -l` 6 file + `node --check` 4 file sạch. Spec: `docs/superpowers/specs/2026-12-10-shared-search-empty-component-design.md`. `DG_VERSION` → `1.19.69`. Không commit git.

- `2026-12-10b`: Legal pages — **card "no section matches" hiện thì cả khối mục lục ẩn**, không chỉ các link bên trong. Yêu cầu: "khi `#dg-a11y-search-empty` xuất hiện thì `<nav class="dg-accessibility-nav">` sẽ ẩn… chuẩn coder chuyên nghiệp dự án doanh nghiệp lớn, không tự động commit git". Đo trước khi sửa (`probe-toc-orphan.cjs`, harness render qua template thật): khi 0 kết quả, `.dg-*-nav` vẫn `display: block`, **350×16px**, còn `border-right: 1px` → khung + nhãn "TABLE OF CONTENTS" mồ côi đúng như ảnh user gửi. Root cause: filter chỉ ẩn **từng link** `[data-dg-filter-toc]`, không ẩn container; desktop grid vẫn giữ track sidebar. Sửa theo contract generic: (1) `doc-filter.js` thêm `data-dg-filter-toc-group` — group ẩn khi **mọi** entry bên trong ẩn và **chỉ khi có query** (trang nghỉ giữ nguyên); set `data-dg-filter-empty` trên scope root làm tín hiệu layout (script sở hữu state, CSS chỉ đọc — không `:has()`, không phụ thuộc thứ tự rule). (2) `doc-filter.css` +1 rule vào hợp đồng `[hidden]`. (3) 8 chỗ trên 4 trang mang marker: `<aside>` + `<nav>` sidebar, và `<div class="dg-*-toc-mobile">` dropdown (**cũng mồ côi** ở <1024px) — gắn cả `<aside>` vì đo được nó vẫn giữ track 280px khi `<nav>` đã ẩn. (4) 4 CSS trang: `[data-dg-doc-scope][data-dg-filter-empty="true"] .dg-*-layout > .dg-*-content { grid-column: 1 / -1 }`. Kiểm chứng **RED→GREEN**: suite mới `check-toc-group.cjs` chạy trên bản chưa sửa → **148/180** (đúng assert khung mồ côi fail); sau sửa → **192/192 PASS** (nav + aside 0×0 không vẽ border ở 390/768/1280, dropdown ẩn, **`contentLeft === layoutLeft`** ở desktop, xoá query khôi phục, 390px không đổi). Hồi quy: `verify.cjs` **846/846**, 6 suite khác + `php -l` → ALL PASS; edge: reduced-motion card hiện + nav ẩn, **no-JS nav/sidebar vẫn hiện đủ 22 link**. `DG_VERSION` → `1.19.68`. Không commit git.

- `2026-12-09e`: Legal pages (Terms + Cookie + Privacy + Accessibility) — **mỗi trang có câu + inbox riêng cho card "no section matches"** thay vì một câu chung trỏ về concierge. Yêu cầu: "muốn mỗi trang có câu riêng (vd Accessibility nên trỏ tới accessibility@ thay vì concierge)… chuẩn coder chuyên nghiệp dự án doanh nghiệp lớn, không tự động commit git". Hiện trạng: 4 hero copy y nguyên một khối (*"…contact our team"* + *"Reach the concierge"* → `/contact/`) → trang accessibility bảo liên hệ concierge dù chính nó công bố `accessibility@`; Privacy/Cookie về form chung thay vì `privacy@` đã in ở §20/§10. Chốt qua `AskQuestion`: copy + inbox trong **data riêng của từng trang**, mapping Terms → `concierge@` / Cookie + Privacy → `privacy@` / A11y → `accessibility@`, kèm bản dịch Đức. Sửa: 4 hàm mới có `apply_filters` — `dg_terms_of_service_search_empty_data()`, `dg_cookie_policy_search_empty_data()`, `dg_privacy_policy_search_empty_data()`, `dg_accessibility_search_empty_data()` → `array{text, action_label, action_url}`; 4 `section-hero.php` chỉ bind 3 giá trị vào `dg_render_search_empty()`, không còn `__()`/`home_url()` inline; `de-DE-pages.php` +7 chuỗi. **Không** thêm `legal@` — địa chỉ đó không tồn tại ở đâu trên site. Giữ nguyên component, `search-empty.css`, token, headline, markup, `hidden` no-JS. Kiểm chứng (render qua template thật + WP stub): `check-empty-copy.cjs` **24/24 PASS** (mailto/nhãn/team/không còn câu chung/`hidden`; 4 câu khác nhau đôi một), `check-de.cjs` **11/11 PASS**, hồi quy `verify.cjs` **839/839 PASS**, `check-empty-layout.cjs` **ALL PASS** 4 trang × 7 viewport (nhãn nút 1 dòng — đo bằng `Range.getClientRects()`, **không** `height/line-height` vì nút flex có padding; tap target 47px ≥ 44). `php -l` 10 file sạch. Spec: `docs/superpowers/specs/2026-12-09-legal-empty-state-copy-design.md`. `DG_VERSION` → `1.19.66`. Không commit git.

- `2026-12-09d`: Legal pages (Terms of Service + Cookie Policy + Accessibility Statement) — **thêm search field giống Privacy Policy** + gom bộ lọc thành **1 component dùng chung** cho cả 4 trang legal. Chốt phạm vi qua `AskQuestion`: dùng component chung sẵn có, card empty state dùng chung, ẩn mục TOC khi target bị lọc mất. Sửa: lib mới `assets/js/lib/doc-filter.js` (classic script, cấu hình hoàn toàn bằng data attribute `data-dg-doc-search` / `data-dg-filter-item` / `data-dg-filter-toc` / `data-dg-doc-scope`, debounce 120ms, idempotent WeakMap); helper mới `dg_render_search_empty()` trong `inc/helpers/ui-components.php`; CSS mới `search-empty.css` (bộ token `--search-empty-*`) + `doc-filter.css` (hợp đồng `[hidden]` — thiếu nó thì `display: block` của nav-link/section thắng UA default của `[hidden]`); 3 hero + 4 `<main>` + 41 section + 4 bộ TOC gắn data attribute; **migrate Privacy** sang lib (xoá `initSearch()` + `.dg-privacy-empty*` ~80 dòng). Kiểm chứng: `verify.cjs` **839/839 PASS** (4 trang × 7 viewport 320→1440): filter/status/TOC ẩn khớp, clear reset toàn bộ, card empty hiện ở 0 kết quả không đè status, `docOverflow = 0`, reduced-motion + no-JS đúng. Hai lỗi phát hiện **nhờ đo, không đoán**: (i) icon card render bằng Geist → chữ "search_off" hiện thành text (sửa selector 0,2,0, đo lại bằng `Range` → ligature 28px); (ii) placeholder Terms 224px > 222px vùng nhập ở 320px → rút còn "Search terms sections". `php -l` 20 file + `node --check` 5 file sạch. `DG_VERSION` → `1.19.65`. Không commit git.

- `2026-11-08e`: My Account → Orders — **sửa bảng lịch sử đơn hàng hiển thị rất xấu ở kích thước mobile** (≤640px). Yêu cầu: tối ưu `<table class="woocommerce-orders-table … account-orders-table">` cho mobile, không đụng tablet/desktop, chuẩn enterprise WordPress, không commit git. Vấn đề (đo bằng Playwright trên mock markup thật, `tmp-resp/account-pagination/measure-orders-mobile.js`): block mobile cũ ở `assets/css/account.css` (`@media (max-width: 768px)`) chỉ style `tbody td` — nhưng WooCommerce render cột đầu là **`<th scope="row">`** (ô Order), không phải `<td>`. Hậu quả đo được ở 390px: ô Order giữ `display: table-cell` (55×47px) → **tự đứng một dòng riêng ở góc trên**, không có nhãn, không có padding đồng nhất, lệch với 4 ô `td` bên dưới (đã là flex, xếp dọc từ y=116) → bảng trông vỡ. Thêm nữa `tbody td:first-child` không còn trỏ vào ô Order (nó là `<th>`) nên **ô Date bị nhận nhầm style "cột đầu"** (bold + màu gold). Root cause: selector dựa trên `:first-child`/`:last-child` thay vì class cột, cộng bỏ sót `<th>`. Sửa — (1) `assets/css/account.css`: thêm block `@media (max-width: 640px)` mới (giữ nguyên block 768px cho tablet 641–768px): `thead` **visually-hidden** (`clip-path: inset(50%)`) thay vì `display: none` → giữ tên cột trong cây trợ năng; `tbody th` + `tbody td` cùng nhận `display: flex; justify-content: space-between; gap: 16px; min-height: 44px` → mọi ô cùng x, cùng rộng, xếp dọc đều; ô Order (`th.woocommerce-orders-table__cell-order-number`) làm **header của card** (số đơn trái, nền riêng, rule đậm hơn) và `::before { content: none }` (không nhãn trùng); ô Date bỏ style "cột đầu" (`font-weight: 400`); ô Actions làm footer, nút "View" full-width + `min-height: 44px` (WCAG 2.5.5); bỏ `transform: translateX(2px)` của `:hover` (không có ý nghĩa trên touch). (2) `woocommerce/myaccount/orders.php`: bọc giá trị ô Total trong `<span class="woocommerce-orders-table__cell-value">` → nếu không, flex tách `<span class="woocommerce-Price-amount">` và text node "for 6 items" thành 2 item. (3) `style.css` `:root`: thêm 9 token component `--account-orders-card-*` / `--account-orders-cell-*` / `--account-orders-button-min-height` (theo §8a token-first, không hard-code trong file trang). Kiểm chứng: `php -l woocommerce/myaccount/orders.php` → không lỗi; Playwright `tmp-resp/account-pagination/verify-orders-mobile.js` (13 viewport 320→1440px) → **ALL PASS**: mobile 320/375/390/414/480/600/639/640px → `thead` còn trong a11y tree, `th`+`td` đều flex, mọi ô cùng x/cùng rộng/xếp dọc, ô Date không còn bold, nút View **44px** ≥ 44px, `docOverflow = 0`; **tablet 641/768px → không đổi** (`th` vẫn `table-cell`, `rowH` 309px, thead `none`); **desktop 1024/1280/1440px → không đổi** (`thead` hiện, mọi ô `table-cell`, `rowH` 72px); so sánh ảnh trước/sau (`orders-before-390.png` ↔ `orders-after3-390.png`) → sau là card gọn gàng, đồng bộ bề rộng. `DG_VERSION` → `1.16.29`. Không commit git.

- `2026-11-08d`: My Account → Orders — **sửa phân trang desktop không hiện dấu `…` (ellipsis)** khi khách có ≤13 trang. Yêu cầu: sau khi tối ưu desktop, người dùng báo *"trong hình là kết quả sau khi bạn làm thì paginate vẫn chưa hiển thị ..."* (kèm ảnh chụp). Không commit git. Chẩn đoán (theo `systematic-debugging`, đo pixel ảnh người dùng): ảnh 1024×514 là ảnh chụp **viewport 1536px đã thu nhỏ còn 1024px** (tỉ lệ 2/3, pill 24px ảnh ↔ 36px CSS); dựng lại 14 cụm pixel trong dải `y=359..382` → #1 là pill active (trang 1), #2–#13 là **11 số (2→12)**, #14 là nút Next → **12 trang, KHÔNG có ellipsis**, khớp 100% với `max_num_pages = 12` của store (113 đơn). Root cause: `woocommerce/myaccount/orders.php` còn nhánh `if ( $total_pages <= $full_limit ) { $visible_wide = range( 1, $total_pages ); }` với `dg_account_orders_pagination_full_limit()` = 13 → 12 ≤ 13 → **cố tình bỏ qua window rộng** và in hết 12 số; điều này **lệch với WooCommerce core** (`paginate_links()`, `mid_size = 2` → 12 trang phải ra `1 2 3 … 12`). Sửa: (1) `inc/woocommerce/account/orders.php` — **xoá hẳn** helper `dg_account_orders_pagination_full_limit()` (kèm filter `dg_account_orders_pagination_full_limit`) vì không còn ngưỡng "hiện đủ"; guard duy nhất còn lại là `$total <= 5` trong `dg_account_orders_page_window()` → danh sách ≤5 trang vẫn hiện đủ, không collapse. (2) `woocommerce/myaccount/orders.php` — xoá nhánh override `$visible_wide = range(1, $total_pages)` → **cả 2 window (compact `current±1`, wide `current±2`) luôn collapse** giống hệt core. (3) `assets/css/account.css` — sửa comment block `@media (min-width: 1280px)` bỏ claim "13 số vừa 1 hàng 745px" (không còn đúng) và mô tả lại hành vi mới. Không đụng CSS layout, không đụng JS. Kiểm chứng: PHP CLI test `tmp-resp/account-pagination/test-window-desktop.php` (bỏ case `full_limit = 13`, thêm case 12 trang khớp ảnh người dùng: `cur=1 total=12 r=2 → 1,2,3,12`, `cur=6 → 1,4..8,12`, `cur=12 → 1,10,11,12`, và case "≤5 trang không collapse") → **ALL PASS**; `php -l` cả 2 file → không lỗi cú pháp; **đo trực tiếp site live** (Chrome DevTools MCP, tab đã đăng nhập, 113 đơn / 12 trang): 1440px trang 1 → `1 2 3 … 12` (**trước: `1 2 3 4 … 12` thiếu dấu `…`**); 1280px trang 6 → `1 … 4 5 6 7 8 … 12`; 1280px trang 12 → `1 … 10 11 12` (`aria-current="page"=12`, đúng 1 nút Previous, không có Next); 1024px → `1 … 5 6 7 … 12` (**không đổi**); 390px → `1 … 5 6 7 … 12` (**không đổi**), `pagH` 93px (Prev/Next 45px ≥ 44px WCAG 2.5.5); ở 1280px dải số 362px ≤ cột 776px → **1 dòng, không tràn**, `docOverflow = 0` ✓. `DG_VERSION` → `1.16.28`. Không commit git.
- `2026-11-08c`: My Account → Orders — **sửa phân trang vỡ ở kích thước desktop** khi lịch sử đơn hàng dài. Yêu cầu: tối ưu phân trang cho desktop giống mobile/tablet, chuẩn enterprise WordPress, không commit git. Vấn đề (đo bằng Playwright trên layout thật ở 1280px — desktop hẹp nhất, cột nội dung 776px): hàng gồm `Previous` (83px) + hàng số + `Next` (58px). **≤13 trang** → vừa khít 1 dòng (745px ≤ 776px), đẹp. **Từ 14 trang** → hàng số vượt cột → `.woocommerce-pagination` (`flex-wrap: wrap`) **gãy thành 2–6 dòng lệch lạch**: `Previous` dòng 1, số trang vắt dòng 2, `Next` rơi dòng cuối (đo 50 trang: `prevRow/numsRow/nextRow` = 0/1/5, cao khối 262px) — tình huống phổ biến ở store enterprise (khách 100+ đơn). Sửa theo đúng pattern window của WooCommerce core (`paginate_links()`, `mid_size`): (1) `inc/woocommerce/account/orders.php` — `dg_account_orders_page_window( int $current, int $total, int $radius = 1 )` nhận `$radius` + thuật toán 3 nhánh giống core; thêm `dg_account_orders_pagination_full_limit(): int` (mặc định 13, có `apply_filters`) → số trang vẫn nằm trọn 1 dòng ở desktop. (2) `woocommerce/myaccount/orders.php` — render **2 tầng window** (compact `current±1` mobile/tablet, wide `current±2` desktop); mỗi trang tag riêng `data-dg-page-out-compact` / `data-dg-page-out-wide` + **2 bộ ellipsis riêng** `data-dg-page-ellipsis="compact"|"wide"` → đúng 1 bộ hiển thị theo breakpoint, không lệch dấu. Desktop dùng window rộng khi tổng trang > 13, ngược lại giữ **đủ 12 số** như cũ. (3) `assets/css/account.css` — block `@media (min-width: 1280px)` mới (`nowrap` + ẩn `[data-dg-page-out-wide]` + hiện ellipsis `wide`); block `@media (max-width: 1279px)` dùng `[data-dg-page-out-compact]` + ellipsis `compact`; rule ellipsis gộp ra khối chung. Kiểm chứng: PHP CLI test `tmp-resp/account-pagination/test-window-desktop.php` (logic window thật, không phải bản port JS) → **ALL PASS**; Playwright `verify-desktop.js` → 12 trang ở 1280/1366/1440/1600/1920px → **đủ 12 số, 1 dòng, 0 ellipsis**; 50 trang → `1 … 23 24 25 26 27 … 50`, **1 dòng, không tràn**; đầu/cuối/second → `1 2 3 … 50` / `1 … 48 49 50` / `1 2 3 4 … 50`; hồi quy mobile 320–640px + tablet 641–1279px → **không đổi**; a11y `aria-current` + `aria-hidden` giữ nguyên; reduced-motion → transition 0s; edge case 50 trang → không tràn ✓; `verify-edge-desktop.js` → **ngưỡng 13/14 trang @1280px**: 13 trang = đủ 13 số (dải số 577px ≤ cột 776px), 14 trang → tự collapse `1 … 5 6 7 8 9 … 14` (dải số 364px), đều 1 dòng, không tràn ✓; **đo trực tiếp site live** (Chrome DevTools MCP): 1440px → đủ 12 số, 1 dòng, cột 776px; 1280px → đủ 12 số, 1 dòng; 834px/390px → `1 2 … 12` (không đổi, không tràn) ✓. `DG_VERSION` → `1.16.27`. Không commit git.
- `2026-11-08b`: My Account → Orders — **sửa phân trang vỡ ở kích thước tablet** (641–1279px). Yêu cầu: tối ưu phân trang cho tablet giống mobile, chuẩn enterprise WordPress, không commit git. Vấn đề (đo bằng Playwright trên layout thật, có sidebar 280px từ 1024px): (1) `.woocommerce-pagination` là `display: flex; flex-wrap: wrap` → `Previous` + hàng 12 số (~530px) + `Next` (~589px tổng) **vượt cột nội dung** (561px ở 641px, 523px ở 1024px) → wrap thành **2–3 dòng lệch lạch** ở 641/768/834/1024/1080/1112px; (2) ở **1024px hàng số tràn khỏi panel** (523px < 530px). Sửa: **tái dụng lại** cơ chế window sẵn có (không viết lại markup) — `assets/css/account.css` thêm block `@media (max-width: 1279px)`: ẩn `[data-dg-page-hidden]` + hiện `.dg-account-pagination__ellipsis` (markup window `dg_account_orders_page_window()` trong `inc/woocommerce/account/orders.php`), `.woocommerce-pagination { flex-wrap: nowrap }` + `.woocommerce-pagination__numbers { flex-wrap: nowrap; flex-shrink: 1; min-width: 0 }` → **ép cả khối 1 hàng duy nhất**; `.woocommerce-pagination__numbers` (mặc định) thêm `flex-wrap: wrap; min-width: 0` → desktop **tự wrap xuống dòng 2** thay vì tràn khi khách có **> 12 trang**. `style.css` `:root` đồng bộ 3 token pill về giá trị desktop (34→36px, 34→36px, 13→14px) để tablet khớp đúng chiều cao/màu desktop. Desktop (≥1280px) **giữ nguyên 12 số** — ngưỡng 1280px (không phải 1200px) vì đo thật: hàng đầy đủ cần 606px, cột nội dung ở 1200px chỉ 696px → **vừa sát 1px** nên dễ wrap; từ 1280px cột rộng 776px → dư 170px. Kiểm chứng Playwright (`tmp-resp/account-pagination/final-verify.js`, 20 viewport 320→1920px): mobile 320–640px → không tràn ngang, Prev/Next cùng hàng, touch target 45px ≥ 44px (WCAG 2.5.5), window `1 … 5 6 7 … 12`; tablet 641/768/834/900/1023/1024/1080/1112/1200/1279px → **1 hàng duy nhất**, không tràn panel; desktop 1280/1440/1920px → 12 số đầy đủ, ellipsis ẩn; trang đầu/cuối → đúng 1 nút điều hướng; `prefers-reduced-motion` → transition 0s; edge case **50 trang** ở 390/834/1440px → không tràn ✓. `aria-current` + `aria-hidden` giữ nguyên. `DG_VERSION` → `1.16.26`. Không commit git.
- `2026-11-08a`: Shipping & Returns — **thanh cuộn của modal Return giống hệt modal Apply** (Careers). Yêu cầu: giao diện thanh cuộn của `<div class="dg-rm-dialog" role="document">` phải giống `<div class="dg-apply-dialog" role="document">`. Vấn đề: `.dg-rm-dialog` có `overflow-y: auto` nhưng **không có** rule `::-webkit-scrollbar` nào → hiện thanh cuộn mặc định của hệ điều hành, không đồng bộ brand. Sửa: `style.css` `:root` (section "Shipping & Returns Component") thêm 4 token `--sr-scrollbar-size: 8px`, `--sr-scrollbar-track: var(--neutral-warm-100)`, `--sr-scrollbar-thumb: var(--neutral-400)`, `--sr-scrollbar-thumb-hover: var(--neutral-500)` — **cùng bảng màu** với `--a-surface-low`/`--a-outline`/`--a-outline-strong` của Careers (cả 2 đều trỏ về `--neutral-warm-100`/`--neutral-400`/`--neutral-500`); `assets/css/shipping-returns.css` thêm block `::-webkit-scrollbar` cho `.dg-rm-dialog` (width/track/thumb/thumb:hover) **mirror y hệt** rule của `.dg-apply-dialog` trong `careers.css`; `careers.css` **không đổi** (baseline tham chiếu). Ghi chú: đo pixel trực tiếp **không đáng tin** vì Chrome dùng *overlay scrollbar* (`offsetWidth - clientWidth === 0`) → cách kiểm chứng đúng là đọc `getComputedStyle(el, '::-webkit-scrollbar')` / `('::-webkit-scrollbar-thumb')` / `('::-webkit-scrollbar-track')` (đã xác nhận `var()` resolve bình thường trong pseudo-element scrollbar). Kiểm chứng Playwright (site live, inject file từ disk): baseline Apply = `width 8px`, thumb `rgb(212,194,194)` r4px, track `rgb(250,249,246)` r4px, transition `background 0.25s`; modal Return ở 320/390/768/1280px → **computed style giống hệt baseline từng thuộc tính** ✓; scroll hoạt động (`maxScrollTop` 299/83 ở mobile) ✓; nút Close vẫn đóng modal ✓; không `pageerror` ✓. `DG_VERSION` → `1.16.25`. Không commit git.
- `2026-11-07n`: Shipping & Returns — **sửa nút Close (×) và Cancel của modal Return không hoạt động**. Yêu cầu: `<button class="dg-rm-close" data-rm-close>` và `<button class="dg-rm-btn dg-rm-btn--secondary" data-rm-close>` bấm không có tác dụng. Vấn đề — có **3 nguyên nhân độc lập**, lộ ra khi chẩn đoán bằng hit-test (`document.elementFromPoint`) + bắt `pageerror` trên site live: (1) **CSS — nút Close bị header đè**: `.dg-rm-close` là `position: absolute` không `z-index`, còn `.dg-rm-header` là `position: relative` và đứng **sau** trong DOM → header vẽ đè lên nút; ở 390px `elementFromPoint` trả về `header.dg-rm-header` (Playwright: *"header intercepts pointer events"*) → click thật của user **không trúng nút**. (2) **JS — `EASE is not defined`**: `shipping-returns.js` dùng biến `EASE` trong `open()`/`close()` nhưng **không khai báo** `const EASE` (khác 14 file JS khác trong theme) → `ReferenceError` ném ra giữa chừng `open()`. (3) **JS — `delay` non-finite**: `animate(children, …, { delay: … ? { each: 0.08 } : 0 })` — Motion v11 không nhận object `{ each }` (đó là cú pháp của `stagger()`) → *"Failed to read the 'delay' property from 'EffectTiming': The provided double value is non-finite"* → vòng reveal `[data-sr-group]` chết. Sửa: `assets/js/shipping-returns.js` thêm `const EASE = [ 0.16, 1, 0.3, 1 ];`, import thêm `stagger` từ Motion và đổi `delay: … { each: 0.08 }` → `stagger(0.08)`; `assets/css/shipping-returns.css` thêm `z-index: 2` cho `.dg-rm-close` để nằm trên `.dg-rm-header`. Kiểm chứng Playwright (site live, inject nguyên file JS + CSS từ disk): 320/390/768/1280px → hit-test nút Close `clickable: true`, click Close / click Cancel / ESC / click overlay **đều đóng modal** (`hidden: true`, `dataOpen: false`, `bodyLock: false`) ✓; focus vào `.dg-rm-close` khi mở và **trả về trigger** `.dg-sr-returns-cta` khi đóng ✓; focus trap 12 lần Tab **luôn trong** dialog ✓; `prefers-reduced-motion: reduce` → hành vi giữ nguyên ✓; **không còn `pageerror`** (trước: 2× `EASE is not defined` + 1× `delay` non-finite) ✓. `DG_VERSION` → `1.16.24`. Không commit git.
- `2026-11-07l`: Careers — **2 nút trong modal Apply nằm cùng một hàng ngang ở mobile** (chỉ mobile; tablet/desktop giữ nguyên). Yêu cầu: trong `<div class="dg-apply-actions">`, nút `Cancel` và `Send application` phải cùng 1 dòng ngang ở mobile. Vấn đề: `.dg-apply-actions` khai báo `flex-direction: column-reverse` ở mobile → 2 nút xếp **dọc**, chỉ từ `min-width: 640px` mới sang hàng ngang. Sửa `assets/css/careers.css`: `.dg-apply-actions` → `flex-direction: row` (mặc định), khối `@media (min-width: 640px)` giữ nguyên `justify-content: flex-end` (tablet/desktop **không đổi**); thêm khối `@media (max-width: 639px)`: `align-items: stretch` + `gap: 0.625rem`, nút `display: flex` (canh giữa 2 chiều) + `align-self: stretch` (đè lại `align-self: flex-start` kế thừa từ `.dg-careers-btn--secondary` → 2 nút **bằng nhau chiều cao**) + `min-height: 44px` (touch target WCAG 2.5.5) + `font-size: 0.75rem` + `letter-spacing: 0.04em` + `padding: 0.75rem 0.625rem`; nút phụ `--secondary` → `flex: 0 0 auto` (rộng theo nội dung), nút chính `--primary` → `flex: 1 1 auto` + `min-width: 0` (chiếm phần còn lại → nhãn "SEND APPLICATION" luôn **1 dòng**, không xuống dòng ở 320px). Kiểm chứng Playwright (site live, inject nguyên file `careers.css` từ disk, mở modal qua `[data-apply-trigger]`): 320/360/390/639px → `flexDirection: row`, 2 nút cùng hàng, cùng cao **44px**, `submitLines: 1`, gap 10px, không overlap, nằm trong dialog, không tràn ngang, không cắt chữ, touch target ≥ 44px ✓; 640/768/1280px → **không đổi** (căn phải, gap 14px, cancel 118.2px / submit 201.5px) ✓; không `pageerror` ✓. `DG_VERSION` → `1.16.23`. Không commit git.
- `2026-11-07m`: Our Ingredients — **bỏ nền glass card của khối chữ Traceable** (chữ nằm trực tiếp trên ảnh, không còn nền/viền/đổ bóng/blur). Yêu cầu: xoá background của `<div class="dg-oi-traceable-content">`. Vấn đề phát hiện khi đo pixel thật: ảnh `traceable.webp` **không đồng nhất** — nền kem sáng (luma ~220) ở trái nhưng chai serum tối (luma ~57) ở giữa. Bỏ nền card hoàn toàn → chữ tối nằm trên chai tối → contrast **1.14–1.89:1** (fail WCAG AA); ảnh cũng không đủ tối để dùng chữ trắng (nền kem sáng → 1.16–2.65:1). Sửa: thay vì nền đục (card) hoặc overlay tối ảnh, dùng **halo sáng quanh nét chữ** (`text-shadow`). `assets/css/our-ingredients.css` — `.dg-oi-traceable-content` bỏ `background`/`border`/`border-radius`/`box-shadow`/`backdrop-filter` + khối `@supports`, bỏ `padding` (chỉ giữ `margin`); 4 rule text thêm `text-shadow: var(--oi-traceable-halo)` (headline dùng `--oi-traceable-halo-wide`). `style.css` `:root` — xoá 6 token card (`--oi-traceable-card-bg/-bg-solid/-border/-radius/-shadow/-blur`), thêm `--oi-traceable-halo` + `--oi-traceable-halo-wide`; `--oi-traceable-rule` alpha 0.25→0.35, footnote 0.88→0.92. Kiểm chứng Playwright (site live, inject nguyên file `our-ingredients.css` + token `--oi-traceable-*` từ `style.css` trên disk; đo contrast bằng pixel thật: glyph tối nhất vs halo sáng quanh nó): card `background: rgba(0,0,0,0)`, `border: 0px solid`, `box-shadow: none`, `backdrop-filter: none`, `padding: 0px` ✓; contrast thực tế 320px → headline **9.88**/body **4.89**/country **13.37**/footnote **6.86**; 390px → 7.89/5.09/13.77/6.40; 640px → 8.99/5.36/9.53/6.45; 768px → 16.36/8.92/16.37/7.35; 1024px → 13.72/7.76/14.71/6.70; 1280px → 14.32/7.90/14.76/6.80 → **đạt WCAG AA** mọi viewport ✓; không tràn ngang ✓; không `pageerror` ✓. `DG_VERSION` → `1.16.23`. Không commit git.
- `2026-11-07k`: Our Ingredients — **bỏ lớp overlay tối của ảnh section Traceable**, khối chữ chuyển sang glass card. Yêu cầu: xoá lớp overlay trong `<div class="dg-oi-traceable-bg">`. Vấn đề phát hiện khi đo pixel thật: overlay `rgba(49,48,48,0.6)` + `mix-blend-mode: multiply` làm tối ảnh ~51%, nhưng **chữ trong section là màu tối** — rule `color: var(--oi-bg)` trỏ tới token đã bị xoá lúc migrate (`--oi-bg` nằm trong "OLD tokens removed") → `var()` rơi về `unset` → kế thừa `--color-on-surface` (#1b1c1a) → **chữ tối trên nền ảnh tối**. Đo contrast thực tế (chụp nền thuần + median màu tại bbox): headline **2.61:1**, body **1.68:1**, country **3.73:1**, footnote **3.22:1** → fail WCAG AA ở cả 390px lẫn 1280px. Sửa: `template-parts/our-ingredients/section-traceable.php` xoá hẳn div overlay; `assets/css/our-ingredients.css` xoá rule `.dg-oi-traceable-overlay`, `.dg-oi-traceable-content` nay là glass card (nền `--oi-traceable-card-bg` + `backdrop-filter: blur(18px)`, fallback nền đặc trong `@supports` theo pattern `contact.css`, border/radius/shadow, padding `clamp(1.5rem,4vw,2.75rem)`), sửa token chết `var(--oi-bg)` → `--oi-traceable-text` (headline/country), body → `--oi-traceable-text-muted`, country border → `--oi-traceable-rule`, footnote (màu sáng, vô hình trên nền sáng) → `--oi-traceable-footnote`; `style.css` `:root` thêm bộ token component `--oi-traceable-*` (Layer 3, không hard-code màu trong file trang). Kiểm chứng Playwright (site live, đo contrast bằng pixel thật): **trước** 2.61/1.68/3.73/3.22 fail AA ✗ → **sau** headline **14.89**, body **8.39**, country **15.89**, footnote **5.65** đạt AA ✓ (AAA cho headline/body/country); 320/390/640/768/1024/1280px không tràn ngang ✓, `backdrop-filter` hoạt động ✓, reduced-motion → nội dung `opacity: 1` ✓, không `pageerror` ✓. `DG_VERSION` → `1.16.22`. Không commit git.
- `2026-11-07j`: Single product — **thoát lightbox thì ảnh bên ngoài giữ nguyên ảnh vừa xem** (parity với Gift Cards). Yêu cầu: lightbox đang ở ảnh 3 → thoát ra thì ảnh chính `#dg-main-image` + thumbnail active phải là ảnh 3. Nguyên nhân: `onChange` của lib chạy ở **mọi** lần render kể cả lúc mở → controller không phân biệt "mở lightbox" (phản ánh state hiện tại) với "user điều hướng" (state phải đổi theo). Sửa: `assets/js/lib/zoom-lightbox.js` → `render(notify)`, `onChange` chỉ chạy khi `notify === true` (prev/next); `open()` gọi `render(false)` (mở không đổi state trang), `next()`/`prev()` gọi `render(true)` (user điều hướng → trang theo). `assets/js/product.js` → `items[]` giữ thêm tham chiếu `thumb`; thêm `onChange` gọi lại `dgChangeImage(item.thumb)` (tái dùng hành vi cache-aware + cập nhật thumbnail active), guard bỏ qua nếu ảnh ngoài đã đúng; `resolveCurrentIndex()` ưu tiên **thumbnail active** (state hiển thị) thay vì so sánh `src` (`src` có thể chưa kịp cập nhật), `src` chỉ là fallback. `assets/js/gift-cards-zoom.js` → `resolveCurrentIndex()` ưu tiên **`window.DGGiftValue.get()`** (state mệnh giá form gửi), `src` chỉ là fallback. Kiểm chứng Playwright (site live): mở (ảnh 1) → `next`×2 → ảnh ngoài + thumbnail active = `shot3` ✓; `Escape` → ảnh ngoài **vẫn `shot3`** (không revert) ✓; mở lại → counter `3 / 4` ✓; `←` → `shot2` ✓; wrap → `shot4` ✓; thoát giữ `shot4` ✓; không `pageerror` ✓; hồi quy Gift Cards (đồng bộ mệnh giá, giữ state, mở lại `3 / 4`) ✓ 390/1280px; hồi quy a11y (focus trap, reduced-motion, aria) ✓. `DG_VERSION` → `1.16.21`. Không commit git.
- `2026-11-07i`: Lightbox — **bộ đếm ảnh không còn dính sát đáy ảnh** (chuyển từ overlay sang flow layout). Vấn đề: `.dg-zoom-modal__counter` là `position: absolute; bottom: 1rem` → phủ lên vùng ảnh; khi ảnh cao khoảng cách thực tế chỉ còn ~14px → trông như bộ đếm bị dính vào ảnh. Sửa: `.dg-zoom-modal` → `display: flex; flex-direction: column; gap: var(--zoom-counter-gap)`; `.dg-zoom-modal__stage` `flex: 1 1 auto; min-height: 0`; counter bỏ `position: absolute` + `translateX(-50%)`, thêm `font-variant-numeric: tabular-nums` (số không nhảy khi đổi ảnh) → khoảng cách đáy ảnh ↔ counter luôn = `gap`, không phụ thuộc vị trí tuyệt đối. Mobile ≤639px: modal chuyển sang **CSS grid 2 hàng** (hàng 1 = ảnh, hàng 2 = `[prev] [counter] [next]`), `align-content: center` → khoảng trống dư chia đều trên/dưới; nút nav `position: static` + `grid-column` → không còn overlay lên bộ đếm. Token mới `--zoom-counter-gap: 1.25rem`; xoá `--zoom-stage-max-height-offset`. Kiểm chứng Playwright (đo `getBoundingClientRect`): gap đáy ảnh ↔ counter = **20px** ở viewport thấp (1280×560/600, 1440×700, 768×500), 29px ở 390px, 88–246px ở viewport cao (trước 14px) ✓; không tràn viewport ✓; mobile 390×844 cân đối (trống 269 trên / 278 dưới) ✓; hồi quy product + gift-cards ✓. `DG_VERSION` → `1.16.20`. Không commit git.
- `2026-11-07h`: Single product — **click vào ảnh chính `#dg-main-image` mở lightbox** + **tách lightbox thành lib dùng chung** (single product + gift cards). Yêu cầu: click ảnh trong `.glass-card` mở lightbox (trước chỉ nút `.dg-zoom-btn` mở được). Vấn đề kiến trúc: có 2 bản lightbox trùng lặp — `#dg-zoom-modal` (single product, inline markup, JS legacy `window.dgOpenZoom/dgCloseZoom/dgZoomPrev/dgZoomNext` với `setTimeout` lồng nhau) và `.dg-gift-zoom-modal` (gift cards, file JS riêng) → sửa 1 bên là lệch bên kia. Sửa: lib mới `assets/js/lib/zoom-lightbox.js` (classic, no deps) → `window.DGZoomLightbox.create({root, items, scope, resolveIndex, onChange})`; trigger dùng **event delegation** trên `document` (`[data-dg-zoom-trigger]`) → preview thẻ quà bị relocate trên mobile/tablet vẫn hoạt động; focus trap + `Escape`/`←`/`→` + restore focus + lock scroll. Partial mới `template-parts/global/zoom-modal.php` (gắn qua data attribute; phải include **sau `</main>`** vì `position: fixed` bị neo sai bởi transform của animation reveal). CSS mới `assets/css/zoom-lightbox.css` (BEM `.dg-zoom-modal__*`, không phụ thuộc Tailwind runtime cho trạng thái mở/đóng; mobile ≤639px nút nav xuống đáy). Token `--zoom-*` trong `style.css`, xoá `--gift-zoom-*`. `woocommerce/content-single-product.php`: ảnh chính thành trigger (`role="button"` + `tabindex="0"` + `aria-label`), bỏ `onclick="dgOpenZoom()"`/`onclick="dgChangeImage(this)"` → `data-dg-zoom-trigger`/`data-dg-thumb`, xoá hẳn markup modal inline. `woocommerce/single-product.php`: include partial mới. `assets/js/product.js`: **xoá hẳn** block zoom legacy (175 dòng) → `initZoomLightbox()` dùng lib; gallery từ `[data-dg-thumb]`, `resolveIndex()` đọc `src` hiện tại của `#dg-main-image` → mở đúng ảnh đang xem. `assets/js/gift-cards-zoom.js`: viết lại dùng lib, giữ đồng bộ mệnh giá (`onChange` → `DGGiftValue.set()`). `template-parts/gift-cards/section-zoom-modal.php`: **xoá**; `section-bento.php`: bỏ inline handler. `assets/css/single-product.css` + `gift-cards.css`: xoá block modal cũ (~210 dòng). `inc/enqueue/{styles,scripts}.php`: handle `dg-zoom-lightbox` (CSS global, JS dep của `dg-product` + `dg-gift-cards-zoom`). Kiểm chứng Playwright (`tmp-resp/zoom-lightbox/verify-*.js`, site live): click ảnh → mở (counter `1 / 4`, ảnh `shot1`, overflow hidden, focus nút đóng) ✓; nút zoom → mở ✓; `→` → `2 / 4` ✓; **focus restore** về `#dg-main-image` / về nút ✓; **focus trap** 5× Tab luôn trong modal ✓; đổi thumbnail → mở đúng `3 / 4` ≡ ảnh đang xem ✓; `Enter` kích hoạt ✓; `role=dialog`/`aria-modal`/`aria-live` ✓; reduced-motion (`transition: 0s`) ✓; 390px nav `48×48` ở đáy ✓; hồi quy gift-cards (đồng bộ mệnh giá, đóng giữ state, mở lại đúng index) ✓ 390/1280px. `DG_VERSION` → `1.16.18`. Không commit git.
- `2026-11-07g`: Gift Cards — **chuyển ảnh trong lightbox → đồng bộ toàn bộ state mệnh giá bên ngoài** (ảnh preview + chip active + hidden input form + nhãn giá nút "Add to Bag"). Vấn đề: đổi mệnh giá ở lightbox mà form vẫn giữ mệnh giá cũ → đơn hàng gửi sai. Sửa: tách state ra module classic độc lập `assets/js/lib/gift-value.js` (mới) — sở hữu DUY NHẤT ảnh preview + chip `[data-amount]` + `input[name="value"]` + `.dg-gift-submit-value`; API `window.DGGiftValue.get()/.set(amount)`. Lý do tách: `gift-cards.js` là ES module (import Motion CDN → CDN lỗi là skip cả module), `gift-cards-zoom.js` là classic script độc lập → module classic độc lập là điểm giao duy nhất. `gift-cards.js` — **xoá hẳn** `initValueChips()` + `swapCardImage()` (logic trùng lặp) → chip mệnh giá do `gift-value.js` gắn listener, vẫn hoạt động kể cả khi ES module bị skip (Motion CDN lỗi). `gift-cards-zoom.js` — `render()` gọi `DGGiftValue.set(item.amount)` (đồng bộ live, không chờ đóng). `inc/enqueue/scripts.php` — handle mới `dg-gift-value`, `dg-gift-cards-zoom` phụ thuộc nó. Kiểm chứng Playwright (`tmp-resp/gift-zoom/sync-*.js`): chuyển ảnh → preview/chip/hidden/nhãn khớp, đóng lightbox giữ state (không revert), mở lại đúng index, mở-đóng ngay không đổi state, **Motion CDN bị chặn → chip + lightbox + đồng bộ vẫn chạy** ✓. `DG_VERSION` → `1.16.17`. Không commit git.
- `2026-11-07f`: Gift Cards — **click vào ảnh thẻ mở lightbox + nút chuyển ảnh prev/next + bộ đếm `1 / 4`**. `template-parts/gift-cards/section-bento.php`: ảnh `.dg-gift-card-image` nay là trigger (`role="button"` + `tabindex="0"` + `aria-label`). `template-parts/gift-cards/section-zoom-modal.php`: thêm `__nav--prev`/`__nav--next` (`chevron_left`/`chevron_right`) + `__counter` (`aria-live="polite"`). `assets/js/gift-cards-zoom.js`: dựng gallery từ `data-card-{amount}` (duyệt `preview.attributes`), `resolveInitialIndex()` đọc `getAttribute('src')` của `.dg-gift-card-image` (vì `gift-cards.js` set `img.src`), wrap-around 2 chiều, click ảnh → mở modal, `ArrowLeft`/`ArrowRight` chuyển ảnh, `Escape` đóng. `assets/css/gift-cards.css`: style `__nav`/`__counter` (token `--gift-zoom-close-bg`), khai báo lại `[hidden]`, `cursor: zoom-in` cho ảnh, mobile ≤639px chuyển nút nav xuống đáy (ảnh chiếm gần hết bề ngang), `__stage` `max-height: calc(90vh - 4rem)`. Kiểm chứng Playwright (`tmp-resp/gift-zoom/gallery-*.js`): cycle 4 mệnh giá wrap cả 2 chiều, bộ đếm đúng, 390/768/1280px nav `48×48`. `DG_VERSION` → `1.16.16`. Không commit git.
- `2026-11-07e`: Gift Cards — **thêm nút zoom (`.dg-zoom-btn`) trên ảnh preview thẻ quà + lightbox xem ảnh đầy đủ**. Markup nút lấy từ single product, nhưng trang Gift Cards là **page template** → `product.js` (chứa `dgOpenZoom()` + `#dg-zoom-modal`) **không được enqueue** → `onclick="dgOpenZoom()"` sẽ ném `ReferenceError`. Sửa: thêm nút vào `template-parts/gift-cards/section-bento.php`; partial mới `template-parts/gift-cards/section-zoom-modal.php` (lightbox đặt **ngoài `<main class="dg-gift">`** để `position: fixed` không bị neo sai bởi transform của animation reveal); `assets/js/gift-cards-zoom.js` (classic script độc lập, không phụ thuộc Motion — giống `gift-cards-card-preview.js`): đọc `src` ảnh theo mệnh giá hiện tại, focus nút close, restore focus, Escape đóng, lock scroll body, khai báo `window.dgOpenZoom` (guard nếu trang đã có `#dg-zoom-modal`); CSS lightbox trong `assets/css/gift-cards.css` + token mới `--gift-zoom-backdrop`/`--gift-zoom-close-*` trong `style.css`; enqueue `dg-gift-cards-zoom` trong `inc/enqueue/scripts.php`. Kiểm chứng Playwright (`tmp-resp/gift-zoom/`): 390/768/1280px → nút `absolute`, `top/right 16px`, `z-index 10`, `40×40`, visible ✓; click → modal `flex` + `is-open`, ảnh đúng `src`, `body` overflow hidden ✓; Escape → đóng + overflow reset + focus restore ✓; ảnh 1200×900 render `1080×810` (đúng tỉ lệ). `DG_VERSION` → `1.16.15`. Không commit git.
- `2026-11-07d`: Wishlist — **ô chọn `.dg-wishlist-card__select` luôn hiện ở mobile + tablet** (desktop giữ hover-reveal). Đo trước khi sửa: ≤767px đã hiện sẵn (rule cũ `@media (max-width: 767px)`), nhưng **768–1023px (tablet) `opacity: 0.0004` → ẩn, chỉ hiện khi hover** ← gap thật. Sửa `assets/css/wishlist.css`: thêm `@media (max-width: 1023px) { .dg-wishlist-card__select { opacity: 1; transform: translateY(0); } }` ngay sau block `:hover`, phủ mobile + tablet; xoá rule trùng lặp cũ trong block `max-width: 767px` (hai nguồn sự thật). Rule mới (0,1,0) nằm sau rule `:hover` (0,3,0) → khi rê chuột ở mobile/tablet, hover vẫn ra `opacity: 1`/`translateY(0)` = trùng trạng thái nghỉ → không nhấp nháy. Không sửa JS — `wishlist.js` không có handler hover nào (chỉ `click`). Kiểm chứng Playwright với CSS live: 390/640/767/768/1023px → `opacity: 1` khi không hover ✓; 1024/1280px giữ nguyên ✓. `DG_VERSION` → `1.16.14`. Không commit git.
- `2026-11-07c`: Shop — **hover nút quick-add ở trạng thái "Added" (desktop) giữ nguyên màu nền như lúc chưa hover**. Rule `.dg-add-to-cart.dg-quick-add--added:hover` dùng `--color-primary-container` = `#f4c2c2` (hồng) trong khi trạng thái nghỉ dùng `--color-tertiary-container` = `#f1ca50` (vàng brand) → hover lệch hẳn sang hồng, vỡ bảng màu. Fix: đổi 2 token sang đúng bộ của trạng thái nghỉ (`--color-tertiary-container` / `--color-on-tertiary-container`), giữ `translateY(-2px)` để vẫn có phản hồi hover. Kiểm chứng Playwright site live: 1024/1280px — bg/color/icon color ≡ giống hệt lúc nghỉ, chỉ transform đổi `0,0`→`0,-2`; 390/768px không đổi. `DG_VERSION` → `1.16.13`. Không commit git.
- `2026-11-07b`: Shop — **bỏ hover của nút quick-add ở mobile + tablet** (desktop giữ nguyên). Đo trước khi sửa: hover ở 390/768px đổi nền sang hồng (`--color-primary-container`) + nhấc nút 2px — touch giữ `:hover` dính sau tap → nút kẹt ở trạng thái đó. Sửa: block `@media (max-width: 1023px)` mới ở `assets/css/shop.css` khai báo lại nền/màu chữ/transform gốc cho `.dg-add-to-cart:hover` + `.dg-add-to-cart.dg-quick-add--added:hover`, kèm tắt sheen sweep theo hover card; xoá 2 rule hover cũ trong block media `< 1024px` (cố tình giữ hiệu ứng nhấc nút, nay trái yêu cầu). Không sửa JS — grep toàn bộ `assets/js/` không có handler hover nào cho `.dg-add-to-cart`/`.dg-quick-add` (chỉ `click`), `:hover` là pseudo-class nên phải xử lý bằng CSS. Kiểm chứng Playwright: 390/768px rest ≡ hover; 1024/1280px giữ nguyên hover-reveal. `DG_VERSION` → `1.16.12`. Không commit git.
- `2026-11-07a`: Single product — **giảm khoảng cách trên section `#product-tabs` ở mobile** (tablet/desktop giữ nguyên 120px). Section dùng utility Tailwind `mt-section-gap` (margin-top: 120px) ở mọi breakpoint → quá lớn ở mobile. Fix: token `--product-tabs-gap-mobile: 48px` trong `style.css` `:root` + `@media (max-width: 767px) { #product-tabs { margin-top: var(--product-tabs-gap-mobile); } }` trong `assets/css/product.css`. Dùng **ID selector** vì Tailwind CDN inject `<style>` runtime vào `<head>` **sau** các file CSS theme → utility class (0,1,0) sẽ thắng; ID (1,0,0) luôn thắng (cùng pattern đã có: `#dg-main-image`, `#sticky-add-to-bag`). Breakpoint 767px khớp `product.js` (`innerWidth < 768` = mobile). Kiểm chứng Playwright trên site live: 320–767px → 48px; 768–1280px → 120px. `DG_VERSION` → `1.16.11`. Không commit git.
- `2026-11-06i`: Header — **fix bug text "Menu" thừa ở desktop**. Root cause: `$nav_aria = esc_attr_e( 'Menu', ... )` — nhầm biến thể `_e` (echo) thay vì `__` (return), nên chữ "Menu" bị in thành text node trong markup và `$nav_aria` thành `null` → `aria-label=""` rỗng. Fix: `esc_attr__()` + comment chống lặp lại. Kiểm chứng bằng render template với WP stub (`tmp-resp/nav-cart-badge/render-header-nav.php`): `aria-label="Menu, 4 items"`, không còn text node thừa. Không đổi `DG_VERSION`.
- `2026-11-06h`: Header — **badge wishlist trên menu item "Wishlist" trong drawer** + **badge TỔNG (giỏ hàng + wishlist) trên nút menu mobile/tablet**. Nút toggle chỉ 40×40px nên chọn 1 pill tổng thay vì 2 pill chồng nhau (đã hỏi user). Helper mới `dg_render_nav_count_badge()` với class riêng `.dg-nav-badge` (**không** dùng `.dg-cart-count` — `DGCartBadge.paint()` sẽ ghi đè giá trị tổng bằng count giỏ hàng); module JS mới `assets/js/lib/nav-badge.js` (`DGNavBadge.setCart/setWishlist/refresh`) giữ 2 bộ đếm và tính tổng. `cart-badge.js` + `wishlist-toggle.js` + `wishlist.js` nối vào module này. Item "Wishlist"/"Cart" trong drawer có badge + `aria-label` server-side. `dg_get_wishlist_count()` memoize theo request (đọc 3 lần/render), cache invalidate trong `dg_set_wishlist()`. CSS: `header-nav.css` §4d-1 (`.dg-nav-badge`) + §4d-2 (gộp badge Cart + Wishlist trong drawer, `position: static` + `margin-left: auto`). `DG_VERSION` → `1.16.7`.
- `2026-11-06g`: Header — **badge số lượng giỏ hàng trên menu item "Cart" trong drawer mobile/tablet** + fix bug badge không ẩn khi count = 0. `dg_inject_mobile_menu_items()` render `dg_render_cart_count_badge()` vào thẻ `<a>` của item Cart (tái dùng helper sẵn có → `DGCartBadge.paint()` cập nhật cả 3 badge cùng lúc). CSS mới §4d-2 trong `header-nav.css` — badge trong drawer nằm **trong flow** (`position: static` + `margin-left: auto`) nên sát mép phải của row, không đè glyph. **Bug fix**: `display: inline-flex` (0,2,0) của rule toggle badge thắng class `hidden` của Tailwind (0,1,0) → badge vẫn hiện khi giỏ rỗng; đã thêm override `.hidden { display: none }`. `DG_VERSION` → `1.16.6`.
- `2026-11-06f`: Header — **badge số lượng giỏ hàng trên nút menu mobile/tablet** (`#dg-mobile-menu-toggle`), animation pop mượt. Icon giỏ hàng desktop bị ẩn dưới 1024px nên mobile/tablet không có chỗ nào hiện số lượng giỏ. Render badge vào nút toggle (tái dùng `dg_render_cart_count_badge()`), module JS mới `assets/js/lib/cart-badge.js` (`DGCartBadge.paint/bump`) là nơi duy nhất vẽ badge + kích hoạt animation (`is-pulse` / `is-first-show`), 6 call site cũ chuyển sang dùng nó. CSS scope dưới `.dg-nav-toggle` trong `header-nav.css` §4d-1 → **desktop giữ nguyên 100%**. `DG_VERSION` → `1.16.5`.
- `2026-11-05t`: chip filter Wishlist — chip **active không đổi style khi hover** (`:hover` → `:not(.is-active):hover`; cùng specificity nên thứ tự rule cũ ghi đè nền active). Chip chưa active giữ nguyên hover. Không nằm trong media query → mobile/tablet/desktop đồng bộ. `DG_VERSION` → `1.15.99`.
- `2026-11-05s`: chip filter Wishlist ở mobile — **giảm font chữ + icon** (font 10px, icon 11px, badge 12px) để text/icon **không còn sát viền chip** (padding 5.5px ở 320px → 9px ở 639px). Bộ giá trị chọn bằng brute-force 3.000+ tổ hợp (`tmp-resp/wl-chip-optimize.js`), ràng buộc tổng 3 chip ≤ content 244px ở 320px. `DG_VERSION` → `1.15.98`.
- `2026-11-05r`: chip filter Wishlist ở mobile — **hiện lại icon** giống desktop + text thoải mái (chip co theo nội dung `repeat(3, auto)` + fluid `clamp()` cho font/padding/gap/icon/badge; ở 320px 3 chip = 231px < content 244px → vừa khít, overflow 0). `DG_VERSION` → `1.15.97`.
- `2026-11-05q`: toolbar Wishlist — "Select (0)" và nút sort **cùng 1 hàng ngang** ở mobile (`grid-template-columns: auto minmax(0,1fr)` trong block `@media (max-width: 639px)` §12b). Icon `schedule` vẫn ẩn để "Recently saved" không bị cắt (tổng cần 241px < content 256px ở 320px). `DG_VERSION` → `1.15.96`.
- `2026-11-05p`: toolbar Wishlist (`.dg-wishlist-toolbar`) mobile-only — 3 chip filter về 1 hàng đều nhau (grid 3 cột), sort full-width 1 hàng riêng, ẩn icon filter + nhãn "Sort by". Block `@media (max-width: 639px)` mới §12b trong `wishlist.css` — tablet/desktop không đổi. `DG_VERSION` → `1.15.95`.
- `2026-11-05o`: nhãn "On sale" (`.dg-wishlist-hero__stat-label--stacked`) về 1 dòng ở mobile.
- `2026-11-04f`: **xoá hẳn** hook báo cáo chrome-devtools (`chrome-devtools-mcp-session-start.ps1` + `.chrome-devtools-tools-cache.json`) — không còn sentinel, không còn inject mỗi phiên. MCP server trong `.cursor/mcp.json` giữ nguyên, tool vẫn dùng được.
- `2026-11-04e`: tắt hook chrome-devtools mặc định (-985 tok/phiên), xoá sentinel, tách changelog sang `docs/CHANGELOG.md`, nén §5/§8. `CLAUDE.md` 60.365 -> 39.120 chars.
- `2026-11-04d`: docs upstream (61 tool) lệch npm `1.12.0` (59 tool) — `--categoryWebauthn=true` bị bỏ qua âm thầm. Luôn đối chiếu `npm dist-tags`.
- `2026-11-04c`: mở đủ 59 tool bằng 6 flag, probe riêng từng flag (13/5/2/2/4/1). Hook replay flag từ `mcp.json`.
- `2026-11-04b`: tích hợp Chrome DevTools MCP; bug Windows `npx` `.cmd` -> phải bọc `cmd /c`.
- `2026-11-04`: rebuild graph về `HEAD`; bỏ số liệu hard-code khỏi §C.1.

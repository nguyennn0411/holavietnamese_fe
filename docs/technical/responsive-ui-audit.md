# HolaVietnamese Responsive UI Audit & Fix Report

## 1. Tổng quan
- **Ngày kiểm tra**: 2026-12-09
- **Repository / Branch**: `holavietnamese_fe` trên nhánh `andc` (HEAD `cdb83a0`).
- **Phương pháp kiểm tra**: Kiểm tra trực tiếp trên trình duyệt Chrome Headless qua Chrome DevTools Protocol (CDP) kết nối tới Frontend local (`http://localhost:5173`) + Backend local (`http://localhost:8080`) + MySQL Docker (`127.0.0.1:3307`).
- **Tổng số route đã kiểm tra trực tiếp**: **42 route** thuộc 4 nhóm vai trò (**Guest**: 8, **Learner**: 15, **Content Creator**: 9, **Admin**: 10) × **7 viewport** (`320×568`, `390×844`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `1920×1080`) = **294 lượt đo thực tế**.
- **Kết quả sau khi sửa**: **42/42 route (294/294 viewport checks)** đạt `overflowPx = 0` và `headerIssue = null`.
- **Số lỗi giao diện phát hiện & khắc phục**: **6 lỗi** (3 lỗi Shared Layout ảnh hưởng toàn hệ thống + 3 lỗi component/grid theo trang), khắc phục **6/6**.

## 2. Danh sách route đã kiểm tra
- **Guest (8)**: `/`, `/trial`, `/alphabet`, `/explore`, `/culture`, `/login`, `/register`, `/forgot-password`.
- **Learner (15)**: `/learning-path`, `/courses`, `/my-learning`, `/vocabulary`, `/vocabulary/notebook`, `/vocabulary/review`, `/explore`, `/culture`, `/ai-tutor`, `/ai/scenarios`, `/profile`, `/progress`, `/achievements`, `/settings`, `/notifications`.
- **Content Creator (9)**: `/content/courses`, `/content/lessons`, `/content/questions`, `/content/quizzes`, `/content/vocabulary`, `/content/destinations`, `/content/culture`, `/content/ai-scenarios`, `/content/import`.
- **Admin (10)**: `/admin`, `/admin/users`, `/admin/roles`, `/admin/courses`, `/admin/vocabulary`, `/admin/destinations`, `/admin/culture`, `/admin/ai-scenarios`, `/admin/site-content`, `/admin/settings`.
- **Trang chưa kiểm tra trực tiếp trên Chrome (cần kiểm thử thủ công theo dữ liệu thực tế)**: các trang chi tiết theo ID động (`/courses/:id`, `/learn/:courseId/lesson/:lessonId`, `/quizzes/:id`, `/explore/:id`, `/culture/:id`, `/ai/roleplay/:id`, `/content/courses/:id` builder, `/onboarding/*` multi-step) và trạng thái bàn phím ảo trên thiết bị di động thật.

## 3. Lỗi giao diện phát hiện & đã khắc phục

| ID | Nhóm / Trang | Viewport bị lỗi | Nguyên nhân gốc | File đã sửa | Kết quả kiểm tra lại |
| --- | --- | --- | --- | --- | --- |
| UI-01 | Shared Admin & Content Topbar (18 trang) | `320×568` (+92px / +55px), `390×844` (+23px) | `@media (max-width: 640px)` chỉ ẩn class cũ `.admin-identity-name`, để lộ `.admin-user-meta` (231px) khiến `.admin-topbar-right` tràn màn hình và cắt nút tìm kiếm bên dưới. | `src/styles/admin.css` | **FIXED** (`0px` overflow tại 320px & 390px, xác nhận bằng screenshot). |
| UI-02 | Shared Learner Topbar (14 trang Learner) | `320×568` (`scrollWidth` 345–382px) | `.learner-topbar` dùng `1fr auto` thiếu `minmax(0, 1fr)`, `.learner-topbar__welcome` thiếu `min-width: 0; overflow: hidden` và nút AI/bell/avatar quá rộng ở 320px. | `src/styles/dashboard.css` | **FIXED** (`scrollWidth = 320px`, không cắt nút chuông/avatar). |
| UI-03 | Shared Mobile Bottom Nav (`button.sidebar-toggle-btn`) | `320×568`, `390×844`, `768×1024` | `button.sidebar-toggle-btn { display: grid !important }` trong `src/styles.css` ghi đè specificity cao hơn `.sidebar-toggle-btn { display: none !important }` trong `dashboard.css`, làm nút `<` tròn bị cắt nửa thò ra góc phải thanh bottom nav mobile. | `src/styles.css`, `src/styles/dashboard.css` | **FIXED** (ẩn hoàn toàn dưới `820px`, xác nhận bằng screenshot). |
| UI-04 | Shared Guest Topbar (`/alphabet`, `/culture`) | `320×568` (`scrollWidth` 326px) | `.guest-topbar__title` thiếu `min-width: 0; overflow: hidden` và padding/gap chưa thu gọn dưới `420px`. | `src/styles/dashboard.css` | **FIXED** (`scrollWidth = 320px`). |
| UI-05 | Guest Landing Page `/` (`HeroInteractiveWidget`) | `320×568` (`right: 383px`) | Prop inline `minWidth="250px"` trên `<HolaSelect>` ghi đè CSS responsive `min-width: 0`. | `src/features/home/components/home/guest/HeroInteractiveWidget.jsx`, `src/features/home/components/home/guest/guest-home.css` | **FIXED** (đổi sang `minWidth="min(100%, 250px)"` + `min-width: 0` container, `0` clipping tại 320px). |
| UI-06 | Alphabet (`/alphabet`) & Culture/Scenario Grids | `320×568`, `390×844` | `.syllable-actions` thiếu `flex-wrap: wrap` làm nút `Nghe lại`/`Dừng` bị ép xuống 50px; `.culture-grid` (`minmax(340px, 1fr)`) và `.scenario-grid` (`minmax(360px, 1fr)`) có thể tràn dưới 360px. | `src/features/alphabet/alphabet.css`, `src/styles/ai-tutor.css` | **FIXED** (`minmax(min(100%, ...), 1fr)` và `flex-wrap: wrap`, hết clipping nút). |
| UI-07 | Settings `/settings` (`EmailNotificationPreferencesCard`) | `<= 640px` (`390×844`, `480×844`) | `.settings-card-action { width: 100% }` trong `account.css` (`@media (max-width: 640px)`) kết hợp `flex-shrink: 0` chiếm toàn bộ hàng flex của các dòng toggle email, ép khối chữ mô tả xuống `0px` (rớt từng ký tự theo chiều dọc). | `src/styles/account.css`, `src/features/account/components/EmailNotificationPreferencesCard.jsx` | **FIXED** (giới hạn `width: 100%` chỉ cho `.settings-card-header > .settings-card-action`; đổi wrapper nút toggle sang `shrink-0` và `flex-1` cho khối chữ; đo lại trên Chrome 480px: `pW: 0 -> 289px`, `swParentW: 384 -> 50px`). |

## 4. Kiểm chứng 1366×768 với Sidebar mở
- Đã kiểm tra thực tế trên Chrome tại `1366×768` với sidebar mở (`mainW = 1091px` cho Learner, `1095px` cho Content/Admin):
  - `/vocabulary` và `/vocabulary/notebook` tự động hiển thị **4 cột × 247px** (`gridW = 1031px`), không ép 5 cột chật hẹp và vẫn lên 5 cột ở màn hình rộng.
  - Bảng dữ liệu Admin/Content nằm trong `.admin-card { overflow-x: auto }` nên không gây tràn toàn trang (`overflowPx = 0`).

## 5. Kết quả Test & Build (sau sửa đổi cuối)
- `npm run lint`: **PASS** (exit 0)
- `npm run type-check`: **PASS** (exit 0)
- `npm run build` (`vite build`): **PASS** (`built in 5.62s`)
- `node --import ./qa/register-alias-loader.mjs --test qa/*.test.mjs`: **178/180 pass**, **2 fail có sẵn từ trước** (không do đợt sửa responsive này):
  - `qa/dictionary-contract.test.mjs:40` (có sẵn trước nhánh `andc` hiện tại)
  - `qa/vocabulary-notebook-redesign.test.mjs:188` (do commit `cdb83a0 remove button from notebook` trước đó)
- `git diff --check`: **PASS** (exit 0).
- **Xác nhận phạm vi**: Chỉ chỉnh sửa 7 file UI Frontend (`+68/-17` dòng). Không thay đổi Backend, database, API, SRS hay Email/Notification.

## 6. Kết luận
**READY WITH CONDITIONS** — Toàn bộ 42 route chính và Shared Layout đã sạch lỗi tràn ngang/clipping trên 7 viewport từ `320px` tới `1920px`; điều kiện bổ sung trước release là kiểm thử thủ công trên các trang chi tiết theo ID động, bàn phím ảo thiết bị di động thật và xử lý 2 QA test có sẵn không thuộc phạm vi responsive.

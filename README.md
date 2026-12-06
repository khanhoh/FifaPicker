# ⚽ FC Online Realtime Draft Picker (Community Edition)

> Phiên bản **pick cầu thủ cho cộng đồng** (Snake Draft, Cấm Cầu Thủ & Xếp Đội Hình theo thời gian thực) dành cho 4 đội cộng đồng **AMT, NK, FFB, TAG**, tách biệt khỏi hệ thống pick riêng của các game thủ thi đấu.

[![CI & Deploy](https://github.com/khanhoh/FifaPicker/actions/workflows/ci.yml/badge.svg)](https://github.com/khanhoh/FifaPicker/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.13.0-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Socket.io](https://img.shields.io/badge/Socket.io-4.8-010101?logo=socket.io&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render-46E3B7?logo=render&logoColor=black)](https://fifapicker.onrender.com)

---

## 🌐 Live Demo & Giao Diện Thực Tế

- **Ứng dụng Live:** [https://fifapicker.onrender.com](https://fifapicker.onrender.com) *(Render Free Tier có thể mất ~30–50 giây để wake up nếu server đang sleep)*
- **Xem nhanh UI không cần đủ 4 người:** [https://fifapicker.onrender.com/smoke](https://fifapicker.onrender.com/smoke)

| Bảng Tổng Quan Broadcast (4 Đội · 23 Vòng) | Chọn Cầu Thủ, Lọc Mùa Thẻ & Thẻ Preview |
| :---: | :---: |
| ![Broadcast Board](docs/images/broadcast-board.png) | ![Player Search & Picker](docs/images/player-picker.png) |

---

## 🎯 Bài Toán & Giải Pháp

### Vấn đề trước đây
Đây là **phiên bản pick dành cho cộng đồng** (tách biệt với phiên pick riêng của các game thủ). Khi cộng đồng tự tổ chức pick đội hình cho 4 team (**AMT, NK, FFB, TAG**) qua Discord + Excel/Google Sheets, việc điều phối thủ công rất dễ phát sinh lỗi:
- Dễ chọn trùng cùng một cầu thủ ở các mùa thẻ khác nhau hoặc tính nhầm tổng quỹ lương ($\le 305$).
- Không có đồng hồ đếm ngược đồng bộ cho người tham gia và màn hình livestream.
- Rớt mạng giữa chừng hoặc restart server làm mất toàn bộ lượt pick và quyền điều khiển.

### Giải pháp
Xây dựng web app **server-authoritative** trên Node.js + Socket.io dành cho **Trọng tài, 4 Đội trưởng cộng đồng, Streamer/Khán giả**:
- Toàn bộ luật Snake Draft, khóa trùng cầu thủ đa mùa, kiểm tra quỹ lương và giới hạn thủ môn được xác thực tại backend.
- Cấp **session token** riêng cho từng vai trò để reconnect đúng vị trí, đồng thời lưu toàn bộ trạng thái room xuống **SQLite (`node:sqlite`)**.
- Tích hợp **Bot Captain** để tự động lấp slot trống khi test hoặc chơi thiếu người.

---

## 🏗️ Tech Stack & Kiến Trúc Hệ Thống

- **Frontend:** React 18, TypeScript, Vite, TailwindCSS, Socket.io Client
- **Backend:** Node.js (`>= 22.13.0`), TypeScript, Express 4, Socket.io 4, Zod, `express-rate-limit`
- **Database & Data:** Built-in SQLite (`node:sqlite` · WAL mode), local JSON snapshot (`10.582` cầu thủ / `53` mùa thẻ), `xlsx` (`Workbook1.xlsx`)
- **Kiểm thử & CI/CD:** `tsx --test` (46 unit tests + integration), Vitest (5 smoke tests), Playwright E2E, GitHub Actions, Render

### Sơ đồ kiến trúc tổng quan

```mermaid
flowchart TB
  subgraph Top["Người Dùng & Tự Động Hóa"]
    direction LR
    Clients["<b>Clients (React + Vite)</b><br/>Trọng tài · 4 Đội trưởng · Khán giả"]
    GHA["<b>GitHub Actions</b><br/>CI E2E + Deploy Hook · Weekly Sync Cron"]
  end

  subgraph Server["Backend Node.js (Express · Socket.io · TypeScript)"]
    direction LR
    API["<b>REST & Zod</b><br/>Rate Limit · CORS"]
    Engine["<b>RoomManager</b><br/>Draft · Ban · Lineup · BotRunner"]
    Search["<b>PlayerSnapshotStore</b><br/>Tìm không dấu · OVR Bonus"]
  end

  subgraph Data["Dữ Liệu & Lưu Trữ"]
    direction LR
    SQLite[("<b>SQLite rooms.db</b><br/>node:sqlite · WAL")]
    Snapshot["<b>Local Snapshot</b><br/>10.582 cầu thủ · 53 mùa"]
    Excel["<b>Workbook1.xlsx</b><br/>Điểm cộng OVR"]
  end

  Clients <-->|"HTTPS + WebSocket<br/>Session Token"| API
  Clients <-->|"Realtime Turn / Timer"| Engine
  GHA -.->|"POST Deploy Hook<br/>(khi code runtime đổi)"| Server
  GHA -.->|"Mở PR hàng tuần"| Snapshot

  Engine <--> SQLite
  Search --> Snapshot
  Search --> Excel
```

### Luồng trạng thái phòng đấu (State Machine)

```mermaid
flowchart LR
  A["Lobby<br/>Đủ 4 đội / Bot"] --> B["Xác Nhận<br/>Mở đồng hồ"]
  B --> C["Snake Draft · 23 Vòng<br/>11 Chính + 12 Dự bị · ≤ 305"]
  C --> D["Chọn Cặp & Ban 5 Thẻ<br/>Luân phiên 1v1"]
  D --> E["Xếp Đội Hình Chính<br/>11 cầu thủ · 1 GK · ≤ 305"]
  E --> F["Chốt & So Sánh<br/>Ban lại hoặc Restart"]
```

---

## ⚙️ Tính Năng Kỹ Thuật Trọng Tâm

1. **Server-Authoritative State Machine (Snake Draft, Ban & Lineup):**
   - Backend quản lý chặt chẽ từng pha từ `Lobby → Draft (1R–8R, -1R..-6R) → Ban (5 lượt) → Lineup`.
   - Khóa chọn trùng cầu thủ ở mọi mùa thẻ khác nhau, chặn vượt quỹ lương `305`, bắt buộc đúng `1 GK` ở đội hình chính và `1 GK` ở danh sách dự bị, xử lý pick bù tự động khi hết giờ.
2. **Phân Quyền Session Token & Bảo Mật API:**
   - Mã phòng 6 ký tự chỉ dùng để tìm phòng; mọi thao tác Trọng tài/Captain được xác thực bằng **session token** do server cấp và lưu trên trình duyệt để reconnect đúng slot khi rớt mạng.
   - Toàn bộ payload REST và Socket events được validate bằng **Zod**, giới hạn tần suất request bằng `express-rate-limit` và kiểm soát origin qua `ALLOWED_ORIGIN`.
3. **Persistence Với SQLite (`node:sqlite`):**
   - `RoomStore` lưu snapshot đầy đủ của room, session token, trạng thái bot, danh sách pick và ban vào SQLite. Khi tiến trình server khởi động lại, các phòng đang hoạt động được khôi phục nguyên trạng mà không cần cơ sở dữ liệu ngoài.
4. **Tìm Kiếm Local-First Với 10.582 Cầu Thủ / 53 Mùa Thẻ:**
   - Thay vì phụ thuộc trực tiếp vào API FIFAaddict ở mỗi lượt tìm kiếm (vốn bị giới hạn `100` kết quả trả về và không tính trước OVR cộng thêm), server tải sẵn snapshot `players.json` + `seasons.json` kết hợp bảng cộng OVR từ `Workbook1.xlsx`.
   - Hỗ trợ tìm kiếm tiếng Việt không dấu, lọc đa vị trí, OVR sau bonus và khoảng lương không bị cắt xén kết quả; dữ liệu được làm mới tự động mỗi tuần qua GitHub Actions (`sync-players.yml`).
5. **Tự Động Hóa Kiểm Thử, Bot Captain & CI/CD Chọn Lọc:**
   - Hỗ trợ `BotRunner` điền slot còn thiếu để 1 người vẫn chạy trọn quy trình Draft → Ban → Lineup, kết hợp `/smoke` preview độc lập (`16` kịch bản UI).
   - Chuỗi kiểm thử gồm **46** server unit test, server integration test, **5** client Vitest test, **6** harness test và Playwright E2E; workflow [ci.yml](.github/workflows/ci.yml) chỉ kích hoạt Render Deploy Hook sau khi toàn bộ CI xanh và commit có thay đổi file runtime.

---

## 🚀 Cài Đặt & Chạy Local

### Yêu cầu môi trường
- **Node.js `>= 22.13.0`** *(bắt buộc cho module tích hợp sẵn `node:sqlite`)*
- `npm` đi kèm Node.js 22+

### Các bước chạy nhanh

```bash
# 1. Clone repository
git clone https://github.com/khanhoh/FifaPicker.git
cd FifaPicker

# 2. Cài đặt dependencies cho root, client và server (server tự build dist/ qua postinstall)
npm install
npm --prefix client install
npm --prefix server install

# 3. Tạo file biến môi trường (tùy chọn cho local, hữu ích khi deploy production)
cp .env.example .env

# 4. Chạy đồng thời Frontend (:3000) và Backend (:5000)
npm run dev
```

Sau khi khởi động, truy cập:
- **App chính:** [http://localhost:3000](http://localhost:3000)
- **Smoke UI Preview (không cần tạo phòng):** [http://localhost:3000/smoke](http://localhost:3000/smoke)

### Mẫu `.env.example`

```env
# Port backend (Render tự động inject PORT)
PORT=5000

# Danh sách CORS origin cho phép ở production (phân tách bằng dấu phẩy)
ALLOWED_ORIGIN=https://fifapicker.onrender.com

# Đường dẫn file SQLite (mặc định lưu tại server/data/rooms.db)
DB_PATH=server/data/rooms.db
```

### Lệnh kiểm tra chất lượng (Verification)

```bash
# Chạy toàn bộ lint + typecheck + unit/smoke/harness tests + build production
npm run verify

# Chạy integration tests (REST + Socket.io) và E2E trình duyệt (Playwright)
npm --prefix server run test:integration
npm run test:e2e
```

---

## ⚖️ Đánh Đổi Kỹ Thuật & Hướng Phát Triển

### Tại sao chọn kiến trúc này?
- **Built-in SQLite (`node:sqlite`) thay vì PostgreSQL/Redis:**
  - *Lý do:* Không tốn chi phí hạ tầng ngoài trên Render Free Tier, truy cập đồng bộ nhanh gọn với WAL mode cho từng room.
  - *Đánh đổi:* Dữ liệu gắn với một instance server duy nhất (chưa scale ngang nhiều node) và trên Render Free Tier đĩa cục bộ sẽ reset khi container redeploy/khởi động lại.
- **Snapshot JSON cục bộ (`10.582` cầu thủ) thay vì proxy trực tiếp FIFAaddict:**
  - *Lý do:* Khắc phục giới hạn 100 kết quả/query từ upstream, hỗ trợ lọc chính xác OVR sau khi cộng từ `Workbook1.xlsx` và tìm kiếm không dấu với độ trễ gần bằng 0.
  - *Đánh đổi:* Thẻ cầu thủ mới phát hành có độ trễ tối đa 1 tuần theo lịch cron đồng bộ (có thể chạy `workflow_dispatch` trên GitHub Actions bất kỳ lúc nào để cập nhật ngay).
- **CI Path Filtering + Render Deploy Hook thay vì Auto-Deploy mọi commit:**
  - *Lý do:* Đảm bảo chỉ code vượt qua toàn bộ lint/test/Playwright E2E mới được đẩy lên production, tránh rebuild vô ích khi chỉ sửa tài liệu (`README.md`, `docs/`) hoặc cấu hình agent (`.agents/`).

### Hướng phát triển tiếp theo
- Tích hợp **Redis Socket.io Adapter + PostgreSQL** nếu mở rộng giải đấu đa phòng đồng thời trên nhiều instance hoặc cần lưu lịch sử mùa giải lâu dài.
- Thêm **màn hình ghi nhận kết quả & bracket loại trực tiếp** sau khi 2 đội khóa đội hình Lineup.
- Đóng gói **Dockerfile** chuẩn hóa môi trường chạy kèm healthcheck cho self-hosting.

---

<details>
<summary>📖 <strong>Chi tiết Luật Snake Draft, Phân Quyền & 16 Case Kiểm Thử <code>/smoke</code></strong></summary>

### Cơ chế Snake Draft (23 cầu thủ / đội)
- **ROUND 1 (`1R – 8R`, 11 cầu thủ chính):** Quỹ lương tối đa `305`, bắt buộc đúng `1 GK`.
  - `1R – 3R`: 1 cầu thủ / 30s.
  - `4R – 7R`: 2 cầu thủ / 60s.
  - `8R`: Pick bù đúng số còn thiếu, lặp đến khi cả 4 đội đủ 11 cầu thủ.
- **ROUND 2 (`-1R – -6R`, 12 cầu thủ dự bị):** Tổng `23` cầu thủ, bắt buộc dự bị có đúng `1 GK`; `-6R` pick bù đến khi đủ.
  - Số lượng pick mỗi lượt: `2 (60s) → 2 (60s) → 3 (90s) → 2 (60s) → 3 (90s)`.
- **Exclusive Pick:** Khi một đội chọn một cầu thủ (ví dụ `L. Messi` mùa `26TS`), mọi mùa thẻ khác của cầu thủ đó bị khóa trên toàn room; hệ thống phân biệt riêng các cầu thủ trùng/na ná tên (`Ronaldo` vs `Cristiano Ronaldo`...).

### Danh sách Test Case nhanh trên `/smoke`
Mở `/smoke` hoặc truyền query string (ví dụ `/smoke?view=ready&role=team&team=3`):
- `D01`–`D03`: Modal xác nhận bắt đầu của Trọng tài, Captain và Khán giả.
- `D04`: Modal lỗi luật Pick (vượt lương `305`, lỗi `GK` chính/dự bị).
- `D05`–`D06`: Tên người chơi trên Broadcast Board và thứ tự vòng `-5R`.
- `P01`: Trang Pick cầu thủ với bộ lọc mùa thẻ, vị trí, OVR, lương.
- `B01`: Trang Ban 5 cầu thủ giữa 2 đội đối đầu.
- `L01`–`L08`: Các trạng thái xếp đội hình Lineup (Trọng tài kết thúc sớm, Captain đã khóa, đội ngoài cặp read-only, yêu cầu End Lineup).

</details>

<details>
<summary>📁 <strong>Cấu Trúc Dự Án</strong></summary>

```text
FifaPicker/
├── Workbook1.xlsx               # Bảng dữ liệu 53 mùa thẻ, điểm cộng OVR và mức cộng tối đa
├── package.json                 # Scripts gốc (dev, verify, build, test:e2e)
├── render.yaml                  # Cấu hình tham chiếu dịch vụ Render
├── playwright.config.ts         # Cấu hình E2E browser tests
├── .github/workflows/
│   ├── ci.yml                   # CI verify + path-filtered Render Deploy Hook
│   └── sync-players.yml         # Cron hàng tuần cập nhật snapshot từ FIFAaddict
├── shared/                      # TypeScript contracts dùng chung Client & Server
├── e2e/
│   └── draft-flow.spec.ts       # Playwright E2E test luồng Draft → Ban → Lineup
├── server/
│   ├── server.js                # Entry shim gọi dist/server.js
│   ├── data/
│   │   ├── players.json         # Snapshot cục bộ 10.582 cầu thủ
│   │   └── seasons.json         # Metadata mùa thẻ & background thẻ
│   └── src/
│       ├── server.ts            # Khởi tạo Express, Socket.io, CORS & cleanup timer
│       ├── roomManager.ts       # Quản lý room, session token, team slots & bot fill
│       ├── draftEngine.ts       # State machine Snake Draft, quỹ lương 305, exclusive pick
│       ├── banEngine.ts         # State machine Ban 5 thẻ & xác thực đội hình Lineup
│       ├── botRunner.ts         # Bot tự động pick, ban và xếp đội hình hợp lệ
│       ├── playerStore.ts       # Tìm kiếm snapshot không dấu & lọc OVR sau bonus
│       ├── fifaService.ts       # Tải/lưu snapshot và đồng bộ API FIFAaddict
│       ├── excelParser.ts       # Đọc dữ liệu mùa thẻ & OVR bonus từ Workbook1.xlsx
│       ├── validation.ts        # Zod schemas & ALLOWED_ORIGIN parser
│       ├── persistence/
│       │   └── roomStore.ts     # Lưu & khôi phục room trên SQLite (node:sqlite)
│       ├── http/routes.ts       # REST endpoints (/api/health, /api/rooms, /api/players)
│       └── socket/              # Socket event handlers & broadcasters
└── client/
    ├── public/logos/            # Logo giải đấu và 4 đội (AMT, NK, FFB, TAG)
    └── src/
        ├── App.tsx              # Điều hướng Gateway / Lobby / Draft / Smoke
        ├── context/             # DraftContext (WebSocket state & reconnect)
        ├── smoke/               # /smoke UI preview & fixture tests (Vitest)
        └── components/          # BroadcastBoard, PlayerSearchPicker, MatchBanView, Lineup...
```

</details>

---

## 📜 Giấy Phép & Dữ Liệu

Đây là **phiên bản pick dành cho cộng đồng FC Online Việt Nam** (các game thủ thi đấu có luồng/ứng dụng pick riêng). Dữ liệu chỉ số gốc được đồng bộ từ API **FIFAaddict**.

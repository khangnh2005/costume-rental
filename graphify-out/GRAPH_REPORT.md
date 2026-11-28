# Graph Report - costume-rental  (2026-11-28)

## Corpus Check
- 124 files · ~62,271 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 22 file(s) not represented in the graph (top: .css 19, (none) 2, .ico 1)

## Summary
- 522 nodes · 1106 edges · 23 communities (16 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a224ed8f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BackEnd/package.json
- (client)/layout.jsx
- FrontEnd/package.json
- cart.controller.js
- compilerOptions
- auth.middleware.js
- SlipModal
- mongoose
- category.model.js
- react
- README.md
- AGENTS.md
- client/slip.route.js
- admin/index.route.js
- next
- user.controller.js
- admin/layout.jsx
- (auth)/components/LoginForm.jsx
- notification.route.js
- auth.controller.js
- client/index.route.js
- user.model.js

## God Nodes (most connected - your core abstractions)
1. `next` - 40 edges
2. `react` - 39 edges
3. `getOptimizedImageUrl()` - 19 edges
4. `axios` - 19 edges
5. `SlipModal()` - 18 edges
6. `apiGet()` - 18 edges
7. `mongoose` - 17 edges
8. `express` - 16 edges
9. `compilerOptions` - 16 edges
10. `useAuth()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `uploadSingle()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/middlewares/admin/uploadCloud.middleware.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `uploadFields()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/middlewares/admin/uploadCloud.middleware.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `createTree()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/helpers/createTree.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `createSelectTree()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/helpers/createTree.js
- `create()` --calls--> `createSelectTree()`  [EXTRACTED]
  BackEnd/controllers/admin/costume.controller.js → BackEnd/helpers/createTree.js

## Import Cycles
- None detected.

## Communities (23 total, 7 thin omitted)

### Community 0 - "BackEnd/package.json"
Cohesion: 0.06
Nodes (41): dotenv, streamifier, streamUpload(), uploadImage(), app, compression, cors, dotenv (+33 more)

### Community 1 - "(client)/layout.jsx"
Cohesion: 0.22
Nodes (4): metadata, Footer(), ClientLayout(), metadata

### Community 2 - "FrontEnd/package.json"
Cohesion: 0.08
Nodes (32): eslintConfig, dependencies, axios@^1.20.0, next@^16.4.6, react@19.3.0, react-dom@19.3.0, devDependencies, eslint@^9 (+24 more)

### Community 3 - "cart.controller.js"
Cohesion: 0.09
Nodes (36): deleteItem(), detail(), getOrderSummary(), index(), TERMINAL_STATUSES, toLocalDateStr(), updatePayment(), updateStatus() (+28 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 5 - "auth.middleware.js"
Cohesion: 0.25
Nodes (4): express, router, express, router

### Community 6 - "SlipModal"
Cohesion: 0.14
Nodes (26): OrderDetailPage(), formatCurrency(), formatDate(), formatDateTime(), getOrderPrimaryPayment(), ORDER_FLOW_STEPS, ORDER_STATUS_CONFIG, ORDER_TABS (+18 more)

### Community 7 - "mongoose"
Cohesion: 0.07
Nodes (33): mongoose, addToCart(), buildCartResponse(), getCart(), removeFromCart(), syncCart(), updateCartItem(), validateCartStock() (+25 more)

### Community 8 - "category.model.js"
Cohesion: 0.05
Nodes (31): 1. Ngôn ngữ & Giao tiếp (Language & Messages), 2. Kiến trúc BackEnd (Node.js & Express), 3. Kiến trúc FrontEnd (Next.js App Router), 4. Tối ưu Token & Tra cứu Sơ đồ (Graphify), Project Conventions & Architecture Guidelines, createPost(), create(), createPost() (+23 more)

### Community 9 - "react"
Cohesion: 0.11
Nodes (34): BankTransferQrBox(), buildFallbackQrUrl(), calcSecondsLeft(), DEFAULT_BANK, formatCountdown(), formatPrice(), Navbar(), ProfileContent() (+26 more)

### Community 10 - "README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 14 - "admin/index.route.js"
Cohesion: 0.16
Nodes (8): systemConfig, express, router, express, router, express, router, express

### Community 15 - "next"
Cohesion: 0.06
Nodes (32): CategoryDetailContent(), CategoryDetailPage(), CategoryEditContent(), CategoryEditPage(), ORDER_STATUS_LABELS, CartCheckoutPage(), itemKey(), BookingModal() (+24 more)

### Community 18 - "(auth)/components/LoginForm.jsx"
Cohesion: 0.24
Nodes (6): LoginForm(), RegisterForm(), LoginPage(), metadata, metadata, RegisterPage()

### Community 21 - "client/index.route.js"
Cohesion: 0.18
Nodes (6): express, router, express, router, express, router

### Community 22 - "user.model.js"
Cohesion: 0.29
Nodes (3): crypto, mongoose, userSchema

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mongoose` connect `mongoose` to `category.model.js`, `BackEnd/package.json`, `cart.controller.js`, `user.model.js`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `BackEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06025369978858351 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `(client)/layout.jsx`, `FrontEnd/package.json`, `SlipModal`, `react`, `admin/layout.jsx`, `(auth)/components/LoginForm.jsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `FrontEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0766488413547237 - nodes in this community are weakly interconnected._
- **Why does `react` connect `next` to `(client)/layout.jsx`, `FrontEnd/package.json`, `SlipModal`, `react`, `(auth)/components/LoginForm.jsx`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `cart.controller.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08865248226950355 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
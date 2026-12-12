# Graph Report - costume-rental  (2026-12-12)

## Corpus Check
- 132 files · ~67,373 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 23 file(s) not represented in the graph (top: .css 19, (none) 2, .example 1)

## Summary
- 570 nodes · 1216 edges · 17 communities (14 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 37 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3b874b69`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BackEnd/package.json
- (client)/layout.jsx
- FrontEnd/package.json
- cart.controller.js
- compilerOptions
- package.json
- SlipModal
- mongoose
- category.model.js
- react
- README.md
- AGENTS.md
- express
- next
- admin/layout.jsx
- auth.controller.js

## God Nodes (most connected - your core abstractions)
1. `next` - 43 edges
2. `react` - 42 edges
3. `apiGet()` - 20 edges
4. `getOptimizedImageUrl()` - 19 edges
5. `axios` - 19 edges
6. `mongoose` - 18 edges
7. `SlipModal()` - 18 edges
8. `apiPost()` - 18 edges
9. `useAuth()` - 17 edges
10. `express` - 16 edges

## Surprising Connections (you probably didn't know these)
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `uploadSingle()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/middlewares/admin/uploadCloud.middleware.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `uploadFields()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/middlewares/admin/uploadCloud.middleware.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `createTree()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/helpers/createTree.js
- `2. Kiến trúc BackEnd (Node.js & Express)` --references--> `createSelectTree()`  [INFERRED]
  .agents/rules/project_conventions.md → BackEnd/helpers/createTree.js
- `cancelOrder()` --calls--> `restoreOrderStock()`  [EXTRACTED]
  BackEnd/controllers/client/order.controller.js → BackEnd/helpers/stockHelper.js

## Import Cycles
- None detected.

## Communities (17 total, 3 thin omitted)

### Community 0 - "BackEnd/package.json"
Cohesion: 0.06
Nodes (43): dotenv, streamifier, streamUpload(), uploadImage(), app, compression, cors, dotenv (+35 more)

### Community 1 - "(client)/layout.jsx"
Cohesion: 0.19
Nodes (7): metadata, CartDrawer(), Footer(), Navbar(), ClientLayout(), metadata, apiPatch()

### Community 2 - "FrontEnd/package.json"
Cohesion: 0.08
Nodes (32): eslintConfig, dependencies, axios@^1.20.0, next@^16.4.6, react@19.3.0, react-dom@19.3.0, devDependencies, eslint@^9 (+24 more)

### Community 3 - "cart.controller.js"
Cohesion: 0.07
Nodes (42): deleteItem(), detail(), getOrderSummary(), index(), TERMINAL_STATUSES, toLocalDateStr(), updatePayment(), updateStatus() (+34 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 5 - "package.json"
Cohesion: 0.18
Nodes (11): devDependencies, concurrently@^10.1.0, name, private, scripts, build, dev, install:all (+3 more)

### Community 6 - "SlipModal"
Cohesion: 0.11
Nodes (24): CategoryDetailContent(), CategoryDetailPage(), CategoryEditContent(), CategoryEditPage(), OrderDetailPage(), formatCurrency(), formatDate(), formatDateTime() (+16 more)

### Community 7 - "mongoose"
Cohesion: 0.06
Nodes (37): mongoose, addToCart(), buildCartResponse(), getCart(), removeFromCart(), syncCart(), updateCartItem(), validateCartStock() (+29 more)

### Community 8 - "category.model.js"
Cohesion: 0.05
Nodes (31): 1. Ngôn ngữ & Giao tiếp (Language & Messages), 2. Kiến trúc BackEnd (Node.js & Express), 3. Kiến trúc FrontEnd (Next.js App Router), 4. Tối ưu Token & Tra cứu Sơ đồ (Graphify), Project Conventions & Architecture Guidelines, createPost(), create(), createPost() (+23 more)

### Community 9 - "react"
Cohesion: 0.07
Nodes (40): LoginForm(), RegisterForm(), ForgotPasswordPage(), LoginPage(), metadata, OtpPasswordContent(), OtpPasswordPage(), metadata (+32 more)

### Community 10 - "README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 14 - "express"
Cohesion: 0.06
Nodes (26): systemConfig, express, router, express, router, express, router, express (+18 more)

### Community 15 - "next"
Cohesion: 0.07
Nodes (36): ORDER_STATUS_LABELS, BookingModal(), CategorySection(), CostumeCard(), CostumeDetailModal(), CostumeFilters(), CostumeReviewsSection(), FeaturedCostumes() (+28 more)

### Community 20 - "auth.controller.js"
Cohesion: 0.09
Nodes (8): resetPassword(), resetPasswordPost(), crypto, nodemailer, forgotPasswordSchema, mongoose, confirmPasswordPost(), extractTokenUser()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mongoose` connect `mongoose` to `category.model.js`, `BackEnd/package.json`, `cart.controller.js`, `auth.controller.js`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `BackEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.057971014492753624 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `(client)/layout.jsx`, `FrontEnd/package.json`, `SlipModal`, `react`, `admin/layout.jsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `FrontEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0766488413547237 - nodes in this community are weakly interconnected._
- **Why does `react` connect `next` to `react`, `FrontEnd/package.json`, `SlipModal`, `(client)/layout.jsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `cart.controller.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06768905341089371 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
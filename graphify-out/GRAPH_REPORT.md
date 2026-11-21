# Graph Report - costume-rental  (2026-11-18)

## Corpus Check
- 82 files · ~33,867 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: .css 15, (none) 2, .ico 1)

## Summary
- 342 nodes · 589 edges · 15 communities (12 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a41fb28f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BackEnd/package.json
- (client)/layout.jsx
- FrontEnd/package.json
- mongoose
- compilerOptions
- index.js
- admin/costume.controller.js
- layout.tsx
- category.model.js
- react
- README.md
- AGENTS.md
- axios

## God Nodes (most connected - your core abstractions)
1. `next` - 31 edges
2. `react` - 24 edges
3. `compilerOptions` - 16 edges
4. `axios` - 12 edges
5. `mongoose` - 11 edges
6. `useAuth()` - 11 edges
7. `getOptimizedImageUrl()` - 11 edges
8. `CostumeCard()` - 10 edges
9. `getClientCategories()` - 10 edges
10. `express` - 9 edges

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

## Communities (15 total, 3 thin omitted)

### Community 0 - "BackEnd/package.json"
Cohesion: 0.06
Nodes (40): dotenv, streamifier, streamUpload(), uploadImage(), app, compression, cors, dotenv (+32 more)

### Community 1 - "(client)/layout.jsx"
Cohesion: 0.09
Nodes (17): LoginForm(), RegisterForm(), metadata, LoginPage(), metadata, metadata, RegisterPage(), Footer() (+9 more)

### Community 2 - "FrontEnd/package.json"
Cohesion: 0.08
Nodes (32): eslintConfig, dependencies, axios@^1.20.0, next@^16.4.6, react@19.3.0, react-dom@19.3.0, devDependencies, eslint@^9 (+24 more)

### Community 3 - "mongoose"
Cohesion: 0.07
Nodes (15): mongoose, crypto, costumeSchema, mongoose, slug, mongoose, sizeSchema, mongoose (+7 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 5 - "index.js"
Cohesion: 0.07
Nodes (13): systemConfig, express@^5.3.0, express, router, express, router, express, router (+5 more)

### Community 6 - "admin/costume.controller.js"
Cohesion: 0.10
Nodes (16): 1. Ngôn ngữ & Giao tiếp (Language & Messages), 2. Kiến trúc BackEnd (Node.js & Express), 3. Kiến trúc FrontEnd (Next.js App Router), 4. Tối ưu Token & Tra cứu Sơ đồ (Graphify), Project Conventions & Architecture Guidelines, create(), createPost(), createSelectTree() (+8 more)

### Community 7 - "layout.tsx"
Cohesion: 0.31
Nodes (6): AuthProvider(), geistMono, geistSans, metadata, RootLayout(), Providers()

### Community 8 - "category.model.js"
Cohesion: 0.10
Nodes (15): createPost(), detail(), getCategoryData(), index(), mongoose, detail(), getAllDescendantCategoryIds(), getCachedCategories() (+7 more)

### Community 9 - "react"
Cohesion: 0.10
Nodes (27): BookingModal(), CategorySection(), CostumeCard(), CostumeDetailModal(), CostumeFilters(), FeaturedCostumes(), HeroBanner(), RentalSteps() (+19 more)

### Community 10 - "README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 12 - "axios"
Cohesion: 0.12
Nodes (5): CategoryDetailContent(), CategoryDetailPage(), CategoryEditContent(), CategoryEditPage(), axios

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `react` to `(client)/layout.jsx`, `FrontEnd/package.json`, `layout.tsx`, `axios`, `admin/layout.jsx`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Should `BackEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06201550387596899 - nodes in this community are weakly interconnected._
- **Why does `mongoose` connect `mongoose` to `category.model.js`, `BackEnd/package.json`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `(client)/layout.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0907563025210084 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `(client)/layout.jsx`, `FrontEnd/package.json`, `axios`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `FrontEnd/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0766488413547237 - nodes in this community are weakly interconnected._
- **Should `mongoose` be split into smaller, more focused modules?**
  _Cohesion score 0.06951871657754011 - nodes in this community are weakly interconnected._
# NexusRM — Relationship & Coalition Management Platform

NexusRM is a self-hosted, graph-native Relationship Management platform built with **Next.js 15**, **React 19**, **Tailwind CSS**, **DaisyUI**, and **Neo4j**. 

Unlike rigid tabular CRMs built around sales pipelines, NexusRM is designed around **human- and coalition-centric networks**, tracking organizations, individuals, coalitions, and multi-hop relationships with a 100% dynamic, schema-driven spreadsheet interface.

---

## ⚡ Core Features

* **100% Dynamic Schema Columns:** No hardcoded column locks. Every column across Organizations, Individuals, and Coalitions is a first-class `:ColumnMeta` node in Neo4j that can be renamed, reordered, edited, or deleted.
* **Graph-Native Backing (Neo4j):** Powered by native Cypher queries over Bolt (`bolt://localhost:7687`), tracking complex graph edges (`[:MEMBER_OF]`, `[:RELATIONSHIP]`).
* **Category Scoping:** 
  * 🏢 **Organizations View:** Displays company-specific columns (Sector, Website, HQ, Coalition Memberships, Relationships).
  * 👤 **Individuals View:** Displays person-specific columns (Role, Affiliation, Coalition Memberships, Relationships).
  * 🏛️ **Coalitions View:** Displays coalition metadata (Governance Flag, Focus Area, Lead Org, Roster Preview, Member Breakdown).
* **Airtable-Style Spreadsheet Grid:**
  * Inline click-to-edit on any cell with instant auto-save (`Enter` saves, `Escape` cancels).
  * Hover controls on column headers to rename (`✏️`) or delete (`🗑️`).
  * Quick-row adder at table bottom.
  * Multi-row checkbox selection for bulk coalition enrollment or deletion.
  * CSV export formatted directly from active view schema.
* **Crisp Brand Media Spaces:** Neutral white backgrounds (`bg-white`) for transparent organization logos and individual avatars.
* **DaisyUI Design System:** Semantic DaisyUI components with built-in theme switcher (`dim`, `nord`, `business`, `corporate`, `night`, `dark`, `light`).

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────┐
│  NexusRM Frontend (Next.js 15 / React 19 / DaisyUI)   │
│  ├── Entities Table (Scoper: All / Orgs / Individuals) │
│  ├── Coalitions Table (Roster & Breakdown Traversal)   │
│  ├── Slide-out Entity Inspector Drawer                 │
│  └── Dynamic Column Manager Modal                      │
└───────────────────────────┬────────────────────────────┘
                            │ fetch JSON
┌───────────────────────────▼────────────────────────────┐
│  Next.js App Router API Routes (/app/api/*)            │
│  ├── /api/entities      (CRUD entities & properties)   │
│  ├── /api/coalitions    (CRUD coalitions)              │
│  ├── /api/columns       (CRUD :ColumnMeta schema)      │
│  ├── /api/memberships   (CRUD [:MEMBER_OF] edges)      │
│  ├── /api/relationships (CRUD [:RELATIONSHIP] edges)   │
│  └── /api/health        (Neo4j Bolt health check)      │
└───────────────────────────┬────────────────────────────┘
                            │ Bolt Protocol (lib/neo4j.ts)
┌───────────────────────────▼────────────────────────────┐
│  Neo4j Community (Docker on bolt://localhost:7687)     │
│  ├── (:Entity {type: 'Organization' | 'Individual'})   │
│  ├── (:Coalition)                                      │
│  ├── (:ColumnMeta)                                     │
│  ├── [:MEMBER_OF {role, status, joinedAt}]             │
│  └── [:RELATIONSHIP {type}]                            │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 Quickstart

### Prerequisites
* **Node.js**: v18.17+ or v20+
* **Docker Desktop**: Running locally (for Neo4j)

### 1. Start Neo4j Database
If the Neo4j container already exists:
```bash
docker start neo4j
```

If provisioning a fresh container:
```bash
docker run -d \
  --name neo4j \
  -p 7474:7474 -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/password1234 \
  neo4j:community
```

### 2. Configure Environment
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Run Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. Production Build
```bash
npm run build
npm run start
```

---

## 📁 Project Structure

```
├── app/
│   ├── api/
│   │   ├── coalitions/route.ts   # Coalition CRUD
│   │   ├── columns/route.ts      # Dynamic :ColumnMeta CRUD
│   │   ├── entities/route.ts     # Entity CRUD & custom property persistence
│   │   ├── health/route.ts       # Neo4j Bolt health check
│   │   ├── memberships/route.ts  # [:MEMBER_OF] graph link management
│   │   └── relationships/route.ts# [:RELATIONSHIP] peer link management
│   ├── globals.css               # Tailwind & DaisyUI directives
│   ├── layout.tsx                # Root layout & theme provider
│   └── page.tsx                  # Main workspace view orchestrator
├── components/
│   ├── AddCoalitionModal.tsx     # Coalition creation modal
│   ├── AddEntityModal.tsx        # Entity creation modal
│   ├── CoalitionsTable.tsx       # Dynamic schema-driven coalitions grid
│   ├── EntitiesTable.tsx         # Dynamic schema-driven entities grid
│   ├── EntityInspector.tsx       # Slide-out dossier & connection drawer
│   ├── ManageColumnsModal.tsx    # Unified column manager (Rename / Delete / Add)
│   ├── Navbar.tsx                # Brand header, stats, theme switcher
│   └── NetworkCanvas.tsx         # Force-directed visual network renderer
├── docs/
│   └── data/                     # Reference data & templates
├── lib/
│   ├── localStore.ts             # Optimistic client cache & schema defaults
│   ├── neo4j.ts                  # Singleton Neo4j Bolt driver & Cypher runner
│   └── types.ts                  # TypeScript schema & data contracts
├── package.json
├── tailwind.config.js
└── tsconfig.json
```

---

## 🔒 Security & Privacy
* NexusRM is self-hosted. All graph data, contact dossiers, and relationship links reside exclusively in your local Neo4j database instance.

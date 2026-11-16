# NexusRM

A self-hosted Relationship & Coalition Management platform built on **Next.js 15**, **React 19**, **DaisyUI 4**, **Tailwind CSS**, and **Neo4j**.

NexusRM replaces rigid, sales-pipeline CRMs with a **graph-native network workspace**. It models organizations, individuals, coalitions, and direct relationships while providing a 100% dynamic, schema-driven spreadsheet interface.

---

## ⚡ What Is Implemented & Working

* **100% Dynamic Column Architecture:**
  * Zero hardcoded/permanent table columns.
  * Every column header (`Name`, `Type`, `Sector / Domain`, `Website`, `Headquarters`, `Coalition Memberships`, `Relationships`, `Governance Flag`, `Roster Preview`, `Breakdown`) is stored in Neo4j as a `:ColumnMeta` schema node.
  * Every column can be renamed, reordered, edited, or deleted directly from the table header (`✏️`/`🗑️`) or via the Column Manager modal.
* **Entities Grid (`/`):**
  * **Organizations View:** Displays organization-specific columns with high-contrast logo rendering.
  * **Individuals View:** Displays individual-specific columns (Role, Affiliation, Memberships).
  * **Inline Editing:** Click any cell to edit inline; press `Enter` to commit to Neo4j, or `Escape` to cancel.
  * **Quick-Add Row:** Bottom table row for rapid record creation.
  * **Multi-Select Bulk Actions:** Checkbox selection to bulk enroll entities into a coalition or bulk delete records.
  * **CSV Export:** Downloads the current view formatted to the active dynamic schema.
* **Coalitions Table:**
  * Manage coalitions, governance flags (*Managed by Us*, *Partner Coalition*, *Observer*), and focus areas.
  * Interactive roster modal to enroll entities with custom roles (*Steering Committee*, *Member*, *Lead*) and statuses (*Active*, *Pending*).
* **Entity Inspector Drawer:**
  * Slide-out dossier drawer for any selected entity.
  * Upload custom logos/avatars (stored locally in `/public/uploads/`).
  * Direct peer-to-peer relationship linker (`[:RELATIONSHIP {type}]`).
* **DaisyUI Design System:**
  * Semantic DaisyUI components with built-in theme switcher (`dim`, `nord`, `business`, `corporate`, `night`, `dark`, `light`).

---

## 🏗️ Architecture & Data Model

```
┌────────────────────────────────────────────────────────┐
│  NexusRM Frontend (Next.js 15 / React 19 / DaisyUI)   │
│  ├── Entities Table (Organizations / Individuals)      │
│  ├── Coalitions Table (Rosters & Member Breakdown)     │
│  ├── Entity Inspector (Side-drawer Dossier)            │
│  └── Manage Columns Modal (Unified Schema Editor)      │
└───────────────────────────┬────────────────────────────┘
                            │ fetch JSON
┌───────────────────────────▼────────────────────────────┐
│  Next.js App Router API Routes (/app/api/*)            │
│  ├── /api/entities      (Entity CRUD & dynamic props)  │
│  ├── /api/coalitions    (Coalition CRUD)               │
│  ├── /api/columns       (Dynamic :ColumnMeta schema)   │
│  ├── /api/memberships   ([:MEMBER_OF] graph links)     │
│  ├── /api/relationships ([:RELATIONSHIP] peer links)   │
│  ├── /api/upload        (Local multipart logo uploads) │
│  └── /api/health        (Neo4j Bolt connection test)   │
└───────────────────────────┬────────────────────────────┘
                            │ Bolt Protocol (lib/neo4j.ts)
┌───────────────────────────▼────────────────────────────┐
│  Neo4j Community (Docker on bolt://localhost:7687)     │
│  ├── (:Entity {id, name, type, ...dynamicProps})       │
│  ├── (:Coalition {id, name, relationshipFlag})         │
│  ├── (:ColumnMeta {id, key, name, type, appliesTo})    │
│  ├── [:MEMBER_OF {role, status, joinedAt}]             │
│  └── [:RELATIONSHIP {type}]                            │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 Quickstart

### Prerequisites
* **Node.js**: `v18.17+` or `v20+`
* **Docker Desktop**: Active on macOS / Linux

### 1. Start the Neo4j Container
If the `neo4j` Docker container already exists:
```bash
docker start neo4j
```

If setting up for the first time:
```bash
docker run -d \
  --name neo4j \
  -p 7474:7474 -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/password1234 \
  neo4j:community
```

### 2. Verify Database Constraints
Run this once in the Neo4j Browser (`http://localhost:7474`) or via Cypher to enforce identity integrity:
```cypher
CREATE CONSTRAINT entity_id_unique IF NOT EXISTS FOR (e:Entity) REQUIRE e.id IS UNIQUE;
CREATE CONSTRAINT coalition_id_unique IF NOT EXISTS FOR (c:Coalition) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT column_meta_id_unique IF NOT EXISTS FOR (col:ColumnMeta) REQUIRE col.id IS UNIQUE;
```

### 3. Configure Environment
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
*(Default settings connect to `bolt://localhost:7687` with user `neo4j` and password `password1234`).*

### 4. Install & Run

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

For production builds:
```bash
npm run build
npm run start
```

---

## 📁 Repository Structure

```
├── app/
│   ├── api/
│   │   ├── coalitions/route.ts   # Coalition CRUD
│   │   ├── columns/route.ts      # Dynamic :ColumnMeta CRUD
│   │   ├── entities/route.ts     # Entity CRUD & property persistence
│   │   ├── health/route.ts       # Neo4j Bolt health check
│   │   ├── memberships/route.ts  # [:MEMBER_OF] link management
│   │   ├── relationships/route.ts# [:RELATIONSHIP] peer link management
│   │   └── upload/route.ts       # Multipart file/logo upload handler
│   ├── uploads/
│   │   └── [filename]/route.ts   # Uploaded media file server
│   ├── globals.css               # Tailwind CSS & DaisyUI directives
│   ├── layout.tsx                # App root shell & theme wrapper
│   └── page.tsx                  # Main workspace view orchestrator
├── components/
│   ├── AddCoalitionModal.tsx     # Coalition creation modal
│   ├── AddEntityModal.tsx        # Entity creation modal
│   ├── CoalitionsTable.tsx       # Schema-driven coalitions grid
│   ├── EntitiesTable.tsx         # Schema-driven entities grid
│   ├── EntityInspector.tsx       # Slide-out dossier & connection drawer
│   ├── ManageColumnsModal.tsx    # Unified column schema editor
│   └── Navbar.tsx                # Header, live Neo4j indicator, theme selector
├── docs/
│   └── data/                     # Reference data & Excel templates
├── lib/
│   ├── localStore.ts             # Optimistic client cache & schema fallbacks
│   ├── neo4j.ts                  # Singleton Neo4j Bolt driver & Cypher runner
│   └── types.ts                  # Core TypeScript types and data contracts
├── public/
│   └── uploads/                  # Uploaded organization logos and avatars
├── .env.example                  # Environment configuration template
├── .gitignore                    # Git ignore rules
├── package.json
├── tailwind.config.js
└── tsconfig.json
```

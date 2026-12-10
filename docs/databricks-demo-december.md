# VDAB Demo Script — December

**Order:** Introduce both → SaaS (connect + AI models + create app) → Workspace (stubbed Field Inspection Hub + AI Builder + custom modules)  
**Demo table:** `dbdemos.vdab.field_inspections`  
**Seed CSV:** `docs/samples/field_inspections.csv`

---

## 0. Opening — both apps on the home page

**Do:** Have SaaS and Workspace VDAB open in separate windows/tabs, both already signed in on the main Apps list.

**Say:**
> “These are two versions of the same Visual Databricks App Builder. The canvas and builder UX are intentionally nearly identical. What differs is **where the product runs** and **how it connects to Databricks**.
>
> **SaaS** is hosted by Xorbix on Azure (`app.vdab.ai`). You’re logged into VDAB itself. Project state lives in a **Xorbix Lakebase**. To use Databricks, users connect workspaces over OAuth and can register AI models for the tenant.
>
> **Workspace / Marketplace** installs **inside** your Databricks workspace as a Databricks App. You’re already in the workspace — there is no separate ‘connect my workspace’ step. Project state lives in a **Lakebase you own**, bound to the App. Actions run on-behalf-of you (OBO).
>
> I’ll start on SaaS to show workspace connection and AI model setup, then switch to the Workspace app where we’ll finish a real Field Inspection Hub with AI Builder and custom Python modules.”

**Pocket contrast (if asked now):**

| | SaaS | Workspace |
|---|---|---|
| Builder host | Azure | Customer Databricks App |
| Project DB | Xorbix Lakebase | Customer Lakebase (`postgres` resource) |
| Workspace link | OAuth App Connection + Authorize | Install / runtime host pin |
| Child App UC SQL | App service principal | Viewer OBO token |

---

## 1. SaaS — connect workspace, AI models, create an app

### 1.1 Databricks Connections

**Do:** Open **Databricks Connections**. Show an authorized workspace (or walk Authorize if you want the consent screen). Point at workspace URL / status; do **not** show client secrets.

**Say:**
> “In SaaS, a tenant admin registers a Databricks **App Connection** — client id and secret — then users click **Authorize**. That’s OAuth Authorization Code + PKCE against the customer workspace. We store the **refresh token encrypted** in our database; access tokens stay in server cache. VDAB never asks you to paste a PAT into the canvas.
>
> From here the builder can list catalogs, warehouses, and deploy child Apps **as the signed-in Databricks user**. Your Unity Catalog data stays in Databricks; only project definitions live in Xorbix Lakebase.”

### 1.2 AI models

**Do:** Open the tenant AI model / AI Builder model settings. Show a registered model (or the platform default) and that it is tied to a workspace connection / endpoint.

**Say:**
> “AI Builder needs a chat model that supports tool calling. Tenants can use a Xorbix default or register their own Model Serving endpoint. For tenant models, an admin stores an **encrypted PAT** used only to call that endpoint — separate from the workspace OAuth connection. Usage and cost for tenant models land in the customer’s workspace.”

### 1.3 Create / open an app on a registered workspace

**Do:** From the Apps list, create a new app **or** open an existing light demo app. When prompted, select one of the **registered / authorized** workspaces. Show the empty or simple canvas briefly so the audience sees parity with Workspace UX — then stop. Do **not** build the Field Inspection Hub here.

**Say:**
> “Creating an app in SaaS means picking a connected workspace as the deploy and resource target. Same drag-and-drop builder you’ll see next. I’m not finishing the inspection app here — that story continues in the Workspace product so we can contrast how that install is already ‘home’ in Databricks.”

**Optional one-liner before switching:**
> “SaaS fit: multi-workspace, hosted onboarding, seats and billing. Workspace fit: data residency, Marketplace install, SEG, per-user UC on generated apps.”

---

## 2. Workspace — stubbed app, then build live

### 2.1 Frame the Workspace product

**Do:** Switch to Workspace VDAB (still on Apps list if useful, then open **Field Inspection Hub**).

**Say:**
> “This builder is a Databricks App in **this** workspace. Databricks injects the host and workspace id from trusted runtime config — the browser cannot point it at another workspace. Identity comes from App ingress headers (`x-forwarded-access-token`). Catalog browse, deploy, and AI all use **my** token. A 403 is never retried as the App service principal.
>
> Builder metadata — projects, ACLs, deployments, audit — sits in **our bound Lakebase Autoscaling** database (resource key `postgres`). Admins bind that at install and grant schema `USAGE, CREATE` to the App service principal. That SP is only for Lakebase credentials for builder state — not for reading your tables as a bypass.”

### 2.2 Tour the stub

**Do:** Open the stubbed app (page title **Demo Workspace App** / Field Inspection Hub). Walk Canvas (or Preview) against what is already generated:

| codeName | What it is today |
|---|---|
| `hubTitle` | Title — Field Inspection Hub |
| `hubIntro` | Intro text |
| `siteName` | Text input |
| `region` | Select — East / West / Central |
| `severity` | Select — Low / Medium / High / Critical |
| `findings` | Text input |
| `submitInspection` | Primary button (no workflow yet) |
| `refreshBoard` | Secondary button (no workflow yet) |
| `photoUpload` | File uploader (in-memory toast only; Volume not wired) |
| `recentModal` | Dialog shell — body still “Modal Content” |

**Not in the stub yet (AI / manual will add):** chart, DataWindow, workflows, modal body content, optional extra buttons. **Do not** introduce Columns or Form — leave the stub layout as-is; only insert new components at the bottom, between existing controls, or inside/new modals.

**Say:**
> “This is a realistic handoff stub — capture controls and a modal shell are named and on the canvas; board data and polish are still open. Table we’ll bind is `dbdemos.vdab.field_inspections`.”

**Quick manual beat (optional, ~1 min):** Tweak a label in the inspector (e.g. Findings) so they see property editing before AI.

### 2.3 Custom code modules

**Do:** Open **Code → `custom_modules.py`**. Paste if not already saved (module source below). Then Workflow:

1. Trigger: `siteName` → `onChange`
2. Action: **Call Custom Module** → `update_submit_label`
3. Preview → type a site name → `submitInspection` label updates

**Say:**
> “When the palette isn’t enough, we drop into Python. Top-level functions get a safe `ctx` — get/set values and labels by codeName. This file ships in the generated Streamlit app. No builder tokens are embedded in it.”

#### Paste-ready modules

```python
"""Field Inspection Hub — demo custom modules.
Top-level functions are callable from Call Custom Module workflow actions.
Matches stub codeNames: siteName, findings, severity, submitInspection.
"""


def _clean_text(value):
    if value is None:
        return ""
    return str(value).strip()


def normalize_inspection_fields(ctx):
    """Title-case site name and trim findings."""
    site = _clean_text(ctx.get_value("siteName")).title()
    findings = _clean_text(ctx.get_value("findings"))
    ctx.set_value("siteName", site)
    ctx.set_value("findings", findings)
    return {"siteName": site, "findingsLength": len(findings)}


def update_submit_label(ctx):
    """Personalize the submit button from the current site name."""
    site = _clean_text(ctx.get_value("siteName"))
    if site:
        ctx.set_label("submitInspection", f"Submit — {site}")
    else:
        ctx.set_label("submitInspection", "Submit inspection")
    return {"siteName": site}


def validate_inspection_before_save(ctx):
    """Require site + findings; escalate label when Critical."""
    site = _clean_text(ctx.get_value("siteName"))
    findings = _clean_text(ctx.get_value("findings"))
    severity = _clean_text(ctx.get_value("severity")) or "Low"

    if not site:
        ctx.set_label("submitInspection", "Site name required")
        return {"ok": False, "error": "siteName"}

    if len(findings) < 10:
        ctx.set_label("submitInspection", "Add more detail in findings")
        return {"ok": False, "error": "findings"}

    if severity == "Critical":
        ctx.set_label("submitInspection", "Submit CRITICAL inspection")
    else:
        ctx.set_label("submitInspection", f"Submit — {site}")

    return {"ok": True, "severity": severity, "siteName": site}
```

### 2.4 AI Builder completes the stub

**Do:** Open AI Builder. Paste **Prompt 1**. Apply when ready. Walk new chart, DataWindow, toast/modal workflows.

**Required after AI (before Preview/Deploy):** For each chart and DataWindow AI bound to `dbdemos.vdab.field_inspections`, open the component → table picker → **reselect the same table** (and set axis/field mappings if empty). AI Builder stores catalog/schema/table only; it does **not** fetch Unity Catalog column metadata. Deploy readiness / chart preview then fails with: *“Unity Catalog column metadata is missing. Reselect the table before previewing the chart.”*

Fix small misses manually if needed.

**Say:**
> “AI Builder calls a serving endpoint in **this** workspace that I can `CAN_QUERY`, using my forwarded user token — not a stored tenant PAT like SaaS. I still approve the proposal. Resources must be real FQNs; the model should not invent catalogs.”

#### Prompt 1 — primary (stub layout unchanged)

```text
Complete this Field Inspection Hub starter without rearranging the existing layout.

Keep these existing codeNames exactly where they are: hubTitle, hubIntro, siteName, region, severity, findings, submitInspection, refreshBoard, photoUpload, recentModal.
Do NOT add Columns or Form. Do NOT move, wrap, or nest the existing controls. Only add new components below the existing stack, between existing components, or inside modals.

Add below photoUpload (at the bottom of the page):
1) BarChart codeName severityChart titled "Open inspections by severity" bound to Unity Catalog table dbdemos.vdab.field_inspections (category = severity; prefer count of rows).
2) DataWindow codeName inspectionsTable titled "Inspection board" bound to the same table, maxRows 50.

Inside recentModal, replace the placeholder body with DataWindow codeName recentInspections bound to dbdemos.vdab.field_inspections, maxRows 20.

Add Button codeName openRecent — label "View recent" — between refreshBoard and photoUpload.

Workflows:
- createWorkflow on openRecent onClick → showModal recentModal.
- createWorkflow on refreshBoard onClick → triggerToast message "Board refreshed" duration short.
- createWorkflow on submitInspection onClick → callCustomModule validate_inspection_before_save, then triggerToast "Inspection validated" duration short.

Do not invent other catalogs/schemas/tables. Do not delete hubTitle or hubIntro.
```

#### Prompt 2 — if Prompt 1 mostly works

```text
Add a LineChart codeName scoreTrend titled "Inspection scores" below severityChart (still at the bottom of the page, no Columns/Form). Bind dbdemos.vdab.field_inspections with x = inspected_at and y = score. Keep all existing components and workflows. Do not rearrange the stub.
```

#### Prompt 3 — fallback if AI asks for clarification

```text
Use table dbdemos.vdab.field_inspections only. SQL warehouse is already bound on the app. Do not add Columns or Form. Proceed with the previous request.
```

#### Backup if AI fails

Manually: drag DataWindow + BarChart to the bottom → bind `dbdemos.vdab.field_inspections` → wire `refreshBoard` toast + `openRecent` / `recentModal` showModal. Say AI is assistive, not required.

### 2.5 Close on Workspace security / deploy (short)

**Do:** Briefly open Settings → Resources or Deploy affordance if useful; don’t block on a full deploy unless rehearsed.

**Say:**
> “Generated child Apps are customer-owned Python/Streamlit in your workspace with their own identity. In this product, runtime SQL and similar paths prefer the **viewer’s OBO token**, so Unity Catalog row filters and column masks apply to the person using the app — unlike SaaS child Apps, which query UC as the **App service principal**.
>
> Same builder skills in both products; different trust boundaries.”

---

## 3. Close

**Say:**
> “SaaS: hosted multi-tenant builder, OAuth workspace connect, tenant AI models, Xorbix Lakebase for project state.
>
> Workspace: in-workspace install, your Lakebase, OBO by default, Marketplace / residency story.
>
> Today we connected and configured on SaaS, then finished Field Inspection Hub on Workspace with custom modules and AI Builder against `dbdemos.vdab.field_inspections`.”

---

## Cheat strip

| Live action | Detail |
|---|---|
| Stub codeNames | `hubTitle`, `hubIntro`, `siteName`, `region`, `severity`, `findings`, `submitInspection`, `refreshBoard`, `photoUpload`, `recentModal` |
| Module to wire | `update_submit_label` ← `siteName.onChange` |
| Table | `dbdemos.vdab.field_inspections` |
| Layout rule | No Columns / Form — add at bottom, between controls, or in modals only |
| Primary AI prompt | Prompt 1 above |

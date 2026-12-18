# AgroCalc 3.0 — Missing Features & Gap Analysis (`MISSING_FEATURES.md`)

**Audit Date:** 2026-12-15  
**Baseline Evaluated:** 107 existing calculators + My Farm Manager + Live Agri + IBJA Bullion  
**Resulting Baseline:** `110` calculators (+ Debt & Vaddi Ledger + Land Passbook + 9 SEO Landing Pages)

---

## 1. Duplicate / Overlapping Calculators Found (Preserved per Policy)

Before proposing additions, existing tools were checked for functional overlap. No existing tools were deleted to avoid breaking bookmarks/history:
- `tool-ppf`, `tool-nps`, and combined `tool-ppf-nps`
- `tool-lumpsum` and `tool-cagr`
- `tool-roi` and `tool-margin`
- `tool-discount` and `tool-percentage`

*(Recommendation for v3.2+: consolidate UI cards with redirect aliases rather than deleting URLs.)*

---

## 2. Domain Gap Matrix Across Indian Rural & Utility Needs

| Domain | Covered Today (110 Tools) | Missing Gap Identified | Priority | Status in v3.0 |
|---|---|---|---|---|
| **Agriculture (Telangana Focus)** | Vaddi, Meter Vaddi, Fertilizer NPK, Spray, Paddy, Kata, Mirchi, Cotton, Borewell, Drip, Livestock, Tractor, Dairy, Cattle Feed, KCC, Rythu Bharosa, Cold Storage, Rainwater, Crop Calendar, Compost, Seed Rate, Irrigation, Crop Profit, Plant Pop, Machinery | **PMFBY Crop Insurance Premium & Shortfall Claim Estimator** (2% Kharif / 1.5% Rabi / 5% Commercial cap) | **P0** | **Implemented** (`tool-pmfby-insurance`) |
| **Education** | None (0 tools in baseline) | **CGPA / SGPA to Percentage & Marks Calculator** (JNTU/OU, CBSE, Direct 10-pt, Marks %) | **P0** | **Implemented** (`tool-cgpa-marks`) |
| **Vehicles & Energy** | Fuel Trip Cost, Fuel Mileage, Solar, AC, Inverter | **EV vs Petrol Vehicle Running Cost & Annual Charging Savings** | **P1** | **Implemented** (`tool-ev-vs-petrol`) |
| **Farmer Debt & Land Records** | Individual calculators only; Farm Manager had only income/expense ledger | **Integrated Debt & Vaddi APR Tracker** + **Bhu Bharati/Dharani Land Passbook Survey Registry** | **P0** | **Implemented** (`farm-manager.js` `debt` & `passbook` tabs) |
| **Soil & Agronomy** | Fertilizer NPK (`tool-fertilizer`) | Soil Health Card pH/EC amendment & Gypsum/Lime requirement calculator | **P1** | Planned (Backlog) |
| **Land Measurement** | Dharani converter, Plot, Layout, 4-sided irregular (`tool-survey`), Leveling, Partition | 3-sided Triangular Plot (Heron's formula) & Telangana Stamp Duty District SRO lookup | **P1** | Planned (Backlog — requires verified SRO fee schedule) |
| **Horticulture & Livestock** | Livestock Meat Weight, Cattle Feed | Polyhouse / Shade-Net MIDH Subsidy Estimator; Poultry Broiler FCR & Batch Profit | **P1** | Planned (Backlog) |
| **Gold & Banking** | Gold Jewellery, Old Gold, Gold Chit, Gold Loan 75% LTV, SGB vs Physical, IBJA page | Gold Hallmarking HUID verification deep-link & SIP Goal Reverse Target ("Needed Monthly SIP") | **P2** | Planned (Backlog) |
| **Business & GST** | GST, Break-even, Margin/Markup, Kirana, Multi-buy | GST Composition vs Regular threshold & Wholesale Mandis Commission (`Arhat` / Market Cess %) | **P2** | Planned (Backlog) |
| **Household & Technology** | Power Bill, Water Bill/Tank, Tiles, Paint, Plaster, Rebar, Data Storage, Time/Date | Transformer/Motor Pump HP vs Borewell Head-Depth Sizing & Subnet/Aspect Ratio dev utilities | **P2 / P3** | Partially covered in `tool-borewell`; standalone planned |
| **Cloud Sync & Cooperative Scale** | Offline `IndexedDB` + `localStorage` + Netlify Postgres | Cloudflare D1 multi-device sync, token-auth backup, FPO/Cooperative shared mandi comparisons | **P1 / P3** | Edge stubs in place; awaiting D1 provisioning |

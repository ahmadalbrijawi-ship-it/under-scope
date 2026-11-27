---
name: Publish schema readiness
description: Avoiding false confidence from a clean database comparison when code expects unapplied schema changes
---

Check the actual development schema against the ORM before treating a clean development/production comparison as evidence that publishing is safe.

**Why:** Both databases can lack the same columns expected by the code. Publish then sees no schema difference while request inserts fail.

**How to apply:** Apply intended schema changes to development using the supported development-only workflow, exercise persistence against that actual database, and inspect the Publish diff before recommending republishing. Production DDL stays in Publish; never add migration commands to build or startup.

# Phase 5 — EF Core migrations and model snapshot

Baseline master: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`. Branch: `refactor/phase-5-ef-migrations`.

## Scope and decision
Seven migration files, seven matching Designer.cs files and one AppDbContextModelSnapshot.cs reviewed. All 15 executable/generated source files retained byte-for-byte. This phase is documentation only; migration history is particularly sensitive, so formatting cleanup, regeneration, squashing and changing historical SQL are deliberately avoided.

| Migration ID | Operations document | Target model document |
|---|---|---|
| 20261111105841_InitialCreate | [Up/Down](20261111105841_InitialCreate.cs.md) | [Designer](20261111105841_InitialCreate.Designer.cs.md) |
| 20261112091126_AddTenantAndDynamicFieldTables | [Up/Down](20261112091126_AddTenantAndDynamicFieldTables.cs.md) | [Designer](20261112091126_AddTenantAndDynamicFieldTables.Designer.cs.md) |
| 20261119120000_AddDynamicFieldDependencies | [Up/Down](20261119120000_AddDynamicFieldDependencies.cs.md) | [Designer](20261119120000_AddDynamicFieldDependencies.Designer.cs.md) |
| 20261120130000_AddCascadingDropdownsAndRequiredOverrides | [Up/Down](20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs.md) | [Designer](20261120130000_AddCascadingDropdownsAndRequiredOverrides.Designer.cs.md) |
| 20261120140000_SyncAppDbContextModel | [Up/Down](20261120140000_SyncAppDbContextModel.cs.md) | [Designer](20261120140000_SyncAppDbContextModel.Designer.cs.md) |
| 20261124120000_AddFormComponentValues | [Up/Down](20261124120000_AddFormComponentValues.cs.md) | [Designer](20261124120000_AddFormComponentValues.Designer.cs.md) |
| 20261124180000_AddGridOwnership | [Up/Down](20261124180000_AddGridOwnership.cs.md) | [Designer](20261124180000_AddGridOwnership.Designer.cs.md) |

[Model snapshot](AppDbContextModelSnapshot.cs.md)

## Historical sequence
1. 20261111105841_InitialCreate: Initial form storage.
2. 20261112091126_AddTenantAndDynamicFieldTables: Tenant ownership and dynamic fields.
3. 20261119120000_AddDynamicFieldDependencies: Conditional field rules.
4. 20261120130000_AddCascadingDropdownsAndRequiredOverrides: Cascading selections and mandatory override.
5. 20261120140000_SyncAppDbContextModel: Synchronize model indexes.
6. 20261124120000_AddFormComponentValues: Reusable component persistence.
7. 20261124180000_AddGridOwnership: Grid ownership and legacy address conversion.

## Review findings
- Migration file inventory is repository history, not proof of applied state in any database.
- Some Down paths are destructive, especially initial table, tenant/dynamic values and component storage. Grid rollback has explicit guards. Do not perform rollback for documentation verification.
- Sync migration adjusts two indexes; raw SQL conditionally creates/drops the dependency index. Existing schema drift should be investigated separately.
- No new migration is introduced. Gateway ApiMaster schema is not part of AppDbContext migrations.

## Verification checklist
From repository root:
```powershell
git diff --exit-code bc33f987af166bd63c5d664f3d4eadcbf5669fd6 HEAD -- api
 dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
``
The diff must be empty (exit 0). Build is optional for this docs-only change. With compatible dotnet-ef 10.x and isolated verification configuration, compare baseline and branch results for migrations list (use --no-connect if available), migrations has-pending-model-changes, and generated migration scripts. Startup calls MigrateAsync, so do not use a shared/production database for verification. No new migration, seed run, database update or rollback is required by this phase.

Read-only SQL against the intended verification database, if checking applied history:
```sql
SELECT MigrationId, ProductVersion FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;
``
Compare exact IDs to repository inventory. A mismatch is not evidence of a Phase 5 change. Test fresh upgrade and legacy conversion only on disposable backed-up fixtures if separately required. Never use live data to exercise destructive Down paths.

No runtime build, database access, EF model check or migration execution performed in this phase. Static verification follows commit. Stop after Phase 5 for user review; no merge or Phase 6 without approval.

# Dynamic Form Prototype — Database

SQL Server; EF Core business context and a separate gateway context. Source: [AppDbContext](api/DynamicForm.Api/Data/AppDbContext.cs), [GatewayDbContext](api/DynamicForm.Gateway/Data/GatewayDbContext.cs), [migrations](api/DynamicForm.Api/Data/Migrations), [seed scripts](database).

## Table catalog
| Table | Responsibility | Important keys / fields |
|---|---|---|
| FormRecords | One current record per tenant | Id, unique TenantId, Name, Category, CategoryId, CategoryDependentOptionId, StudentStatus, Priority |
| Categories | Tenant parent options | Id, TenantId, Name, IsActive; unique tenant/name |
| CategoryDependentOptions | Child options | Id, TenantId, ParentCategoryId, OptionValue, OptionLabel, DisplayOrder, IsActive |
| DynamicFieldDefinitions | Tenant field metadata | Id, TenantId, Label; unique tenant/label |
| DynamicFieldDependencies | Visibility and requiredness | TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId, RequiredOverride, IsActive, DisplayOrder |
| DynamicFieldValues | Persisted dynamic field values | FormRecordId, DynamicFieldDefinitionId, TenantId, nullable Value; unique record/definition |
| FormComponentValues | Standalone or grid child values | TenantId, FormRecordId, ComponentKey, InstanceKey, GridKey, DisplayOrder, ValuesJson |
| ApiMaster | Gateway routing | Id, TenantId, ApiCode, HttpMethod, TargetUrl, IsActive; unique tenant/code/method |
| __EFMigrationsHistory | Applied EF migration history | MigrationId, ProductVersion |

## Relationships and integrity
```mermaid
erDiagram
 CATEGORIES ||--o{ CATEGORY_DEPENDENT_OPTIONS : parent
 CATEGORIES o|--o{ FORM_RECORDS : category
 CATEGORY_DEPENDENT_OPTIONS o|--o{ FORM_RECORDS : selected_child
 FORM_RECORDS ||--o{ DYNAMIC_FIELD_VALUES : owns
 DYNAMIC_FIELD_DEFINITIONS ||--o{ DYNAMIC_FIELD_VALUES : defines
 DYNAMIC_FIELD_DEFINITIONS ||--o{ DYNAMIC_FIELD_DEPENDENCIES : activated_by
 FORM_RECORDS ||--o{ FORM_COMPONENT_VALUES : owns
```
Category/child relationships and component ownership use composite tenant keys. Dynamic value relationships use single-column record and definition FKs plus a separate TenantId; application checks remain important. Component instance uniqueness is (TenantId, FormRecordId, InstanceKey), regardless of grid. ValuesJson has an ISJSON check. GridKey null denotes standalone instances; DisplayOrder determines grid order. ApiMaster is a separate routing table, not a business EF relationship.

## Persistence
RecordController validates tenant, category/child membership, applicable dynamic rules and component/grid values before applying mappings and one SaveChangesAsync. Static save preserves prior dynamic values. Hidden values remain stored. Submitted grids replace their collection; omitted grids preserve existing rows subject to validation. Uploads calculate file integrity without creating a file table, writing a form record, or adding an EF migration.

## Migrations
Current tracked migration source names (inspect actual applied history separately):
- 20261111105841_InitialCreate
- 20261112091126_AddTenantAndDynamicFieldTables
- 20261119120000_AddDynamicFieldDependencies
- 20261120130000_AddCascadingDropdownsAndRequiredOverrides
- 20261120140000_SyncAppDbContextModel
- 20261124120000_AddFormComponentValues
- 20261124180000_AddGridOwnership

Business startup applies pending migrations. Historical environments may have additional applied IDs; investigate drift rather than manually editing migration history. ApiMaster is created/seeded by SQL, not EF business migrations. Run existing seed scripts in the intended isolated database: conditional visibility, cascading dropdowns/conditional mandatory and ApiMaster. Review prerequisites and fixtures first. ApiMaster seeds eight codes for discovered tenants (categories/records plus tenant 2); insert-if-absent does not repair existing inactive or customized rows.

## Read-only verification
```sql
SELECT DB_NAME() AS CurrentDatabase;
SELECT MigrationId, ProductVersion FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;
SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive FROM dbo.ApiMaster ORDER BY TenantId, ApiCode;
SELECT TenantId, ApiCode, HttpMethod, COUNT(*) AS DuplicateCount
FROM dbo.ApiMaster GROUP BY TenantId, ApiCode, HttpMethod HAVING COUNT(*) > 1;
SELECT * FROM dbo.Categories WHERE TenantId = 2;
SELECT * FROM dbo.CategoryDependentOptions WHERE TenantId = 2;
SELECT * FROM dbo.DynamicFieldDefinitions WHERE TenantId = 2;
SELECT TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId, RequiredOverride, IsActive
FROM dbo.DynamicFieldDependencies WHERE TenantId = 2 ORDER BY ParentFieldKey, TriggerValue;
SELECT * FROM dbo.FormRecords WHERE TenantId = 2;
SELECT * FROM dbo.DynamicFieldValues WHERE TenantId = 2;
SELECT TenantId, FormRecordId, ComponentKey, GridKey, InstanceKey, DisplayOrder, ValuesJson
FROM dbo.FormComponentValues WHERE TenantId = 2 ORDER BY GridKey, DisplayOrder;
SELECT TenantId, FormRecordId, InstanceKey, COUNT(*) AS DuplicateCount
FROM dbo.FormComponentValues GROUP BY TenantId, FormRecordId, InstanceKey HAVING COUNT(*) > 1;
SELECT v.Id FROM dbo.DynamicFieldValues v
JOIN dbo.FormRecords r ON r.Id = v.FormRecordId
JOIN dbo.DynamicFieldDefinitions d ON d.Id = v.DynamicFieldDefinitionId
WHERE v.TenantId <> r.TenantId OR v.TenantId <> d.TenantId;
```
Expected duplicate/ownership violation queries return zero rows. Compare snapshots before popup save, after main Save, after reload and after a file-only upload. See [Verify-TR06.sql](database/Verify-TR06.sql). Run writes only in approved isolated databases.

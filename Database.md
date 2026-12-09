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
| FormAttachments | Persisted attachment metadata | Id, TenantId, FormRecordId, OriginalFileName, RelativePath, ContentType, FileSizeBytes, Sha256, CreatedAt |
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
 FORM_RECORDS ||--o{ FORM_ATTACHMENTS : owns
```
Category/child relationships and component ownership use composite tenant keys. Dynamic value relationships use single-column record and definition FKs plus a separate TenantId; application checks remain important. Component instance uniqueness is (TenantId, FormRecordId, InstanceKey), regardless of grid. ValuesJson has an ISJSON check. GridKey null denotes standalone instances; DisplayOrder determines grid order. ApiMaster is a separate routing table, not a business EF relationship.

## Persistence
RecordController validates tenant, category/child membership, applicable dynamic rules and component/grid values before applying mappings and one SaveChangesAsync. Static save preserves prior dynamic values. Hidden values remain stored. Submitted grids replace their collection; omitted grids preserve existing rows subject to validation. Independent TR-06 uploads remain validation-only. TR-07 combined saves persist FormAttachments metadata using composite tenant/record FK with cascade deletion; file bytes are stored separately. LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes. RecordController.PutWithFiles disables form binding, calls MultipartRecordReader.ReadAsync, validates the deserialized DTO and opens a serializable SQL transaction before SaveCoreAsync. Shared form validation/mapping and AttachmentSubmission.Apply check tenant-owned attachment IDs and final count; new files are promoted before SaveChangesAsync. After SQL commit, Complete deletes obsolete files. Disposal cleans new files on known pre-commit failure; uncertain commit preserves files and logs reconciliation. The existing JSON Put uses SaveCoreAsync without attachment changes. Retrieval checks tenant and ID in AttachmentController, opens the file and returns a stream; gateway StreamFile uses ResponseHeadersRead and forwards content headers.

## Migrations
Current tracked migration source names (inspect actual applied history separately):
- 20261111105841_InitialCreate
- 20261112091126_AddTenantAndDynamicFieldTables
- 20261119120000_AddDynamicFieldDependencies
- 20261120130000_AddCascadingDropdownsAndRequiredOverrides
- 20261120140000_SyncAppDbContextModel
- 20261124120000_AddFormComponentValues
- 20261124180000_AddGridOwnership
- 20261203160000_AddFormAttachments

Business startup applies pending migrations. Historical environments may have additional applied IDs; investigate drift rather than manually editing migration history. ApiMaster is created/seeded by SQL, not EF business migrations. Run existing seed scripts in the intended isolated database: conditional visibility, cascading dropdowns/conditional mandatory and ApiMaster. Review prerequisites and fixtures first. ApiMaster seeds eleven codes for discovered tenants (categories/records plus tenant 2); insert-if-absent does not repair existing inactive or customized rows.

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


## TR-07 attachment verification
```sql
SELECT Id,TenantId,FormRecordId,OriginalFileName,RelativePath,ContentType,FileSizeBytes,Sha256,CreatedAt FROM dbo.FormAttachments WHERE TenantId=2;
SELECT TenantId,FormRecordId,COUNT(*) AS AttachmentCount FROM dbo.FormAttachments GROUP BY TenantId,FormRecordId HAVING COUNT(*)>5;
SELECT RelativePath,COUNT(*) AS DuplicateCount FROM dbo.FormAttachments GROUP BY RelativePath HAVING COUNT(*)>1;
```
Compare each actual RelativePath with disk under the configured root and use Get-FileHash -Algorithm SHA256. SQL cascade does not remove disk files automatically. Tenant headers are filtering/routing, not authentication. No malware scanning, durable idempotency or automatic orphan reconciliation is implemented. Database and filesystem are not a distributed atomic transaction; uncertain commit outcomes require reconciliation. Browser preview/download buffers a Blob even though the gateway streams the response. Browser PDF support varies.

## TR-08 — Micro-frontend prototype (feature branch)
The core Webpack build supports optional runtime project extensions at `/?extensions=1&demoTenant=2` (add `&static=false` for dynamic mode). Normal URLs and Vite retain the existing workflow. The development-only project endpoint reads active tenant metadata via GET_PROJECT_CONFIG, using the existing tenant header. Tenant selection is a simulation, not authentication. The remote JavaScript is trusted and public on the local development servers; no cross-tenant asset authorization is implemented. Use synthetic data and an isolated database only.

The runtime loader validates the configured entry URL, caches scripts/containers/modules, initializes the Webpack default share scope and resolves exports. Project components and pages are selected by metadata. Configured onChange methods receive a frozen snapshot of core and synthetic draft values; only discountAmount and netAmount may be returned as draft updates. A revision guard ignores stale calculation results. Configured beforeSave methods run after existing validation and before the unchanged multipart save call. The extra client rule is not server-enforced. Discount and approval are illustrative, not persisted. Project navigation is within the extension panel; switching the test tenant reloads the page and discards unsaved state. A form-instance CustomEvent bus emits change/save/calculation/approval events; subscribers are cleaned up. Advanced production monitoring and performance work are deferred.

ProjectMaster stores tenant, project, version, container and remote path; ProjectExtensionMaster stores module, export, type, configuration JSON and activity. A filtered unique index allows one active project per tenant. Run the separate additive SQL script; no existing schema migration is changed.

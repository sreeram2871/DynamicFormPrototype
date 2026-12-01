-- Read-only checks in the isolated verification database, after running Seed-ApiMaster.sql.
SELECT DB_NAME() AS DatabaseName;
SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive
FROM dbo.ApiMaster ORDER BY TenantId, ApiCode, HttpMethod;
SELECT TenantId, ApiCode, HttpMethod, COUNT(*) AS DuplicateCount
FROM dbo.ApiMaster GROUP BY TenantId, ApiCode, HttpMethod HAVING COUNT(*) > 1;
-- Expected: no missing rows for tenants discovered by the seed.
WITH Tenants AS (SELECT DISTINCT TenantId FROM dbo.Categories UNION SELECT DISTINCT TenantId FROM dbo.FormRecords UNION SELECT 2),
Codes AS (SELECT 'FILE_UPLOAD' AS ApiCode UNION ALL SELECT 'FILE_UPLOAD_RAW')
SELECT t.TenantId, c.ApiCode FROM Tenants t CROSS JOIN Codes c
WHERE NOT EXISTS (SELECT 1 FROM dbo.ApiMaster a WHERE a.TenantId=t.TenantId AND a.ApiCode=c.ApiCode AND a.HttpMethod='POST' AND a.IsActive=1);
-- Existing disabled or customized routes are intentionally not overwritten.
SELECT MigrationId, ProductVersion FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;

-- TR-09: register routes for tenants already represented in ApiMaster.
-- Execute against the intended verification database after confirming the API base URL.
-- This script is additive: it never changes or deletes existing routes.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.ApiMaster', N'U') IS NULL
    THROW 50001, 'ApiMaster is missing. Run Seed-ApiMaster.sql first.', 1;

DECLARE @BusinessApiBaseUrl nvarchar(900) = N'http://localhost:5196';
-- IMPORTANT: Change @BusinessApiBaseUrl if your API listens on another host or port.

;WITH Routes AS (
    SELECT Code, Method, Path FROM (VALUES
      (N'FORM_SAVE_WITH_PROJECT', N'POST', N'/api/v1/form-records/current/with-project'),
      (N'FORM_SAVE_WITH_PROJECT_AND_FILES', N'POST', N'/api/v1/form-records/current/with-project-and-files'),
      (N'GET_PROJECT_RECORD', N'GET', N'/api/v1/form-records/current/project')
    ) r(Code, Method, Path)
), Tenants AS (
    SELECT DISTINCT TenantId FROM dbo.ApiMaster WHERE TenantId > 0
)
INSERT dbo.ApiMaster (TenantId, ApiCode, HttpMethod, TargetUrl, IsActive)
SELECT t.TenantId, r.Code, r.Method, CONCAT(@BusinessApiBaseUrl, r.Path), 1
FROM Tenants t CROSS JOIN Routes r
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ApiMaster a
    WHERE a.TenantId = t.TenantId AND a.ApiCode = r.Code AND a.HttpMethod = r.Method
);

COMMIT TRANSACTION;

-- Read-only inspection: verify the three TR-09 routes for every intended tenant.
SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive
FROM dbo.ApiMaster
WHERE ApiCode IN (N'FORM_SAVE_WITH_PROJECT', N'FORM_SAVE_WITH_PROJECT_AND_FILES', N'GET_PROJECT_RECORD')
ORDER BY TenantId, ApiCode;

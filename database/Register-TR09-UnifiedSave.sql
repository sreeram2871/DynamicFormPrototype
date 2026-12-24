-- Run manually after API deployment and the existing ApiMaster seed.
-- Does not modify any existing gateway mapping.
IF OBJECT_ID('dbo.ApiMaster', 'U') IS NULL
    THROW 50001, 'ApiMaster is missing. Run Seed-ApiMaster.sql first.', 1;

INSERT dbo.ApiMaster(TenantId, ApiCode, HttpMethod, TargetUrl, IsActive)
SELECT DISTINCT TenantId, 'FORM_SAVE_WITH_PROJECT', 'POST',
       'http://localhost:5196/api/v1/form-records/current/with-project', 1
FROM dbo.ApiMaster existing
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ApiMaster mapping
    WHERE mapping.TenantId = existing.TenantId
      AND mapping.ApiCode = 'FORM_SAVE_WITH_PROJECT'
      AND mapping.HttpMethod = 'POST'
);

-- Unified multipart route; existing JSON route remains available.
INSERT dbo.ApiMaster(TenantId, ApiCode, HttpMethod, TargetUrl, IsActive)
SELECT DISTINCT TenantId, 'FORM_SAVE_WITH_PROJECT_AND_FILES', 'POST',
       'http://localhost:5196/api/v1/form-records/current/with-project-and-files', 1
FROM dbo.ApiMaster existing
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ApiMaster mapping
    WHERE mapping.TenantId = existing.TenantId
      AND mapping.ApiCode = 'FORM_SAVE_WITH_PROJECT_AND_FILES'
      AND mapping.HttpMethod = 'POST'
);

-- Read project-specific values for editing an existing tenant record.
INSERT dbo.ApiMaster(TenantId, ApiCode, HttpMethod, TargetUrl, IsActive)
SELECT DISTINCT TenantId, 'GET_PROJECT_RECORD', 'GET',
       'http://localhost:5196/api/v1/form-records/current/project', 1
FROM dbo.ApiMaster existing
WHERE NOT EXISTS (
 SELECT 1 FROM dbo.ApiMaster m WHERE m.TenantId=existing.TenantId
 AND m.ApiCode='GET_PROJECT_RECORD' AND m.HttpMethod='GET'
);

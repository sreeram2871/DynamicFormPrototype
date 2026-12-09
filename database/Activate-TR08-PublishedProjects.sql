-- Run AFTER publishing both versioned remote folders. Local prototype only.
-- Change version to an existing published version to activate or roll back.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @Version nvarchar(32)='1.0.0';
IF (SELECT COUNT(*) FROM dbo.ProjectMaster WHERE (TenantId=2 AND ProjectCode='PNG' OR TenantId=3 AND ProjectCode='Customer_B') AND Version=@Version) <> 2
  THROW 50002, 'Both target project version rows must exist before activation.', 1;
UPDATE dbo.ProjectMaster SET IsActive=0 WHERE TenantId IN (2,3);
UPDATE dbo.ProjectMaster SET IsActive=1,
  RemoteEntryPath=CONCAT('/projects/',ProjectCode,'/',Version,'/remoteEntry.js')
WHERE (TenantId=2 AND ProjectCode='PNG' OR TenantId=3 AND ProjectCode='Customer_B') AND Version=@Version;
COMMIT;

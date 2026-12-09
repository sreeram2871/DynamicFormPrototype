-- Activate or roll back ONE tenant's project after verifying its published assets.
-- Edit these three values for the target project; other tenants remain unchanged.
SET XACT_ABORT ON;
DECLARE @TenantId int=2, @ProjectCode nvarchar(64)='PNG', @Version nvarchar(32)='1.0.0';
BEGIN TRANSACTION;
DECLARE @TargetId int;
SELECT @TargetId=Id FROM dbo.ProjectMaster WITH (UPDLOCK,HOLDLOCK)
WHERE TenantId=@TenantId AND ProjectCode=@ProjectCode AND Version=@Version;
IF @TargetId IS NULL THROW 50002, 'Target project version does not exist.', 1;
IF NOT EXISTS(SELECT 1 FROM dbo.ProjectExtensionMaster WHERE ProjectId=@TargetId AND IsActive=1)
  THROW 50003, 'Target project version has no active extension metadata.', 1;
UPDATE dbo.ProjectMaster SET IsActive=0 WHERE TenantId=@TenantId AND Id<>@TargetId AND IsActive=1;
UPDATE dbo.ProjectMaster SET IsActive=1,
  RemoteEntryPath=CONCAT('/projects/',ProjectCode,'/',Version,'/remoteEntry.js')
WHERE Id=@TargetId;
COMMIT;
SELECT TenantId,ProjectCode,Version,RemoteEntryPath,IsActive FROM dbo.ProjectMaster WHERE TenantId=@TenantId ORDER BY Version;

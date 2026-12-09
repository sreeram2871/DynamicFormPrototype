-- Register an inactive version of ONE project using compatible existing metadata.
-- Publish and verify the new version first. For changed contracts edit the new rows before activation.
SET XACT_ABORT ON;
DECLARE @TenantId int=2, @ProjectCode nvarchar(64)='PNG',
  @SourceVersion nvarchar(32)='1.0.0', @NewVersion nvarchar(32)='1.1.0';
BEGIN TRANSACTION;
DECLARE @SourceId int, @NewId int;
SELECT @SourceId=Id FROM dbo.ProjectMaster WITH (UPDLOCK,HOLDLOCK)
WHERE TenantId=@TenantId AND ProjectCode=@ProjectCode AND Version=@SourceVersion;
IF @SourceId IS NULL THROW 50004, 'Source project version does not exist.', 1;
IF EXISTS(SELECT 1 FROM dbo.ProjectMaster WITH (UPDLOCK,HOLDLOCK) WHERE TenantId=@TenantId AND ProjectCode=@ProjectCode AND Version=@NewVersion)
  THROW 50005, 'Target version already exists; no metadata was changed.', 1;
INSERT dbo.ProjectMaster(TenantId,ProjectCode,ContainerName,RemoteEntryPath,Version,ContractVersion,IsActive)
SELECT TenantId,ProjectCode,ContainerName,CONCAT('/projects/',ProjectCode,'/',@NewVersion,'/remoteEntry.js'),@NewVersion,ContractVersion,0
FROM dbo.ProjectMaster WHERE Id=@SourceId;
SET @NewId=CONVERT(int,SCOPE_IDENTITY());
INSERT dbo.ProjectExtensionMaster(ProjectId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label,ConfigurationJson,IsActive)
SELECT @NewId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label,ConfigurationJson,IsActive
FROM dbo.ProjectExtensionMaster WHERE ProjectId=@SourceId;
COMMIT;
SELECT * FROM dbo.ProjectMaster WHERE Id=@NewId;

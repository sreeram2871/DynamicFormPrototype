-- TR-08 prototype metadata. Run manually in the same isolated DB as the API/Gateway.
-- Additive and repeatable; existing project versions and route mappings are not overwritten.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.ProjectMaster','U') IS NULL
BEGIN
  CREATE TABLE dbo.ProjectMaster (
    Id int IDENTITY PRIMARY KEY,
    TenantId int NOT NULL CHECK(TenantId > 0),
    ProjectCode nvarchar(64) NOT NULL,
    ContainerName nvarchar(64) NOT NULL,
    RemoteEntryPath nvarchar(500) NOT NULL,
    Version nvarchar(32) NOT NULL,
    ContractVersion int NOT NULL CHECK(ContractVersion > 0),
    IsActive bit NOT NULL DEFAULT 0,
    CONSTRAINT UQ_ProjectMaster UNIQUE(TenantId, ProjectCode, Version)
  );
  CREATE UNIQUE INDEX UX_ProjectMaster_ActiveTenant ON dbo.ProjectMaster(TenantId) WHERE IsActive=1;
END;
IF OBJECT_ID('dbo.ProjectExtensionMaster','U') IS NULL
BEGIN
  CREATE TABLE dbo.ProjectExtensionMaster (
    Id int IDENTITY PRIMARY KEY,
    ProjectId int NOT NULL REFERENCES dbo.ProjectMaster(Id),
    ExtensionCode nvarchar(64) NOT NULL,
    ExtensionType nvarchar(16) NOT NULL CHECK(ExtensionType IN ('Component','Method','Page')),
    ExposedModule nvarchar(100) NOT NULL,
    ExportName nvarchar(64) NOT NULL,
    Label nvarchar(100) NOT NULL,
    ConfigurationJson nvarchar(max) NOT NULL DEFAULT N'{}' CHECK(ISJSON(ConfigurationJson)=1),
    IsActive bit NOT NULL DEFAULT 1,
    CONSTRAINT UQ_ProjectExtension UNIQUE(ProjectId, ExtensionCode)
  );
END;
IF NOT EXISTS (SELECT 1 FROM dbo.ProjectMaster WHERE TenantId=2 AND ProjectCode='PNG' AND Version='1.0.0')
  INSERT dbo.ProjectMaster(TenantId,ProjectCode,ContainerName,RemoteEntryPath,Version,ContractVersion,IsActive)
  SELECT 2,'PNG','pngProject','http://localhost:3001/remoteEntry.js','1.0.0',1,
    CASE WHEN EXISTS (SELECT 1 FROM dbo.ProjectMaster WHERE TenantId=2 AND IsActive=1) THEN 0 ELSE 1 END;

INSERT dbo.ProjectExtensionMaster(ProjectId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label,ConfigurationJson)
SELECT p.Id,e.Code,e.Kind,e.Module,e.ExportName,e.Label,e.Config
FROM dbo.ProjectMaster p CROSS JOIN (VALUES
 ('WELCOME_UI','Component','./WelcomeComponent','default','Welcome',N'{"placement":"hidden"}'),
 ('DISCOUNT_UI','Component','./DiscountPanel','default','Order details',N'{"placement":"beforeSave","displayOrder":10}'),
 ('CALC_DISCOUNT','Method','./ExtensionMethods','calculateDiscount','Calculate discount',N'{"event":"onChange","fieldKey":"orderAmount","allowedUpdates":["discountAmount","netAmount"]}'),
 ('CALC_CUSTOMER','Method','./ExtensionMethods','calculateDiscount','Calculate discount',N'{"event":"onChange","fieldKey":"customerType","allowedUpdates":["discountAmount","netAmount"]}'),
 ('VALIDATE_FORM','Method','./ExtensionMethods','validateForm','Project validation',N'{"event":"beforeSave"}'),
 ('APPROVAL_PAGE','Page','./ApprovalPage','default','Order approval',N'{"placement":"navigation","displayOrder":10}')
) e(Code,Kind,Module,ExportName,Label,Config)
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0'
AND NOT EXISTS (SELECT 1 FROM dbo.ProjectExtensionMaster x WHERE x.ProjectId=p.Id AND x.ExtensionCode=e.Code);
IF NOT EXISTS (SELECT 1 FROM dbo.ProjectMaster WHERE TenantId=3 AND ProjectCode='Customer_B' AND Version='1.0.0')
  INSERT dbo.ProjectMaster(TenantId,ProjectCode,ContainerName,RemoteEntryPath,Version,ContractVersion,IsActive)
  SELECT 3,'Customer_B','customerBProject','http://localhost:3002/remoteEntry.js','1.0.0',1,
    CASE WHEN EXISTS (SELECT 1 FROM dbo.ProjectMaster WHERE TenantId=3 AND IsActive=1) THEN 0 ELSE 1 END;
INSERT dbo.ProjectExtensionMaster(ProjectId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label)
SELECT p.Id,'WELCOME_UI','Component','./WelcomeComponent','default','Welcome'
FROM dbo.ProjectMaster p WHERE p.TenantId=3 AND p.ProjectCode='Customer_B' AND p.Version='1.0.0'
AND NOT EXISTS (SELECT 1 FROM dbo.ProjectExtensionMaster e WHERE e.ProjectId=p.Id AND e.ExtensionCode='WELCOME_UI');
IF OBJECT_ID('dbo.ApiMaster','U') IS NULL
  THROW 50001, 'Run Seed-ApiMaster.sql first.', 1;
INSERT dbo.ApiMaster(TenantId,ApiCode,HttpMethod,TargetUrl,IsActive)
SELECT t.TenantId,'GET_PROJECT_CONFIG','GET','http://localhost:5196/api/v1/project-config',1
FROM (SELECT TenantId FROM dbo.ApiMaster UNION SELECT 1 UNION SELECT 2 UNION SELECT 3) t
WHERE NOT EXISTS (SELECT 1 FROM dbo.ApiMaster a WHERE a.TenantId=t.TenantId AND a.ApiCode='GET_PROJECT_CONFIG' AND a.HttpMethod='GET');
COMMIT;

-- For both newly seeded and existing databases, run Update-TR08-BusinessUI.sql next.

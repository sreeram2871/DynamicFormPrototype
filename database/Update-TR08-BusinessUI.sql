-- TR-08 Phase 18: business UI placement for the existing local sample metadata.
-- Run after Seed-TR08-Projects.sql. Does not change core records or active remote versions.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
UPDATE e SET ConfigurationJson=JSON_MODIFY(e.ConfigurationJson,'$.placement','hidden')
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0' AND e.ExtensionCode='WELCOME_UI';

UPDATE e SET Label='Order details',
  ConfigurationJson=JSON_MODIFY(JSON_MODIFY(e.ConfigurationJson,'$.placement','beforeSave'),'$.displayOrder',10)
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0' AND e.ExtensionCode='DISCOUNT_UI';

UPDATE e SET Label='Order approval',
  ConfigurationJson=JSON_MODIFY(JSON_MODIFY(e.ConfigurationJson,'$.placement','navigation'),'$.displayOrder',10)
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0' AND e.ExtensionCode='APPROVAL_PAGE';

UPDATE e SET ConfigurationJson=JSON_MODIFY(e.ConfigurationJson,'$.placement','hidden')
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=3 AND p.ProjectCode='Customer_B' AND p.Version='1.0.0' AND e.ExtensionCode='WELCOME_UI';

INSERT dbo.ProjectExtensionMaster(ProjectId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label,ConfigurationJson)
SELECT p.Id,'CUSTOMER_SUMMARY','Component','./CustomerSummary','default','Customer summary',N'{"placement":"afterFields","displayOrder":10}'
FROM dbo.ProjectMaster p WHERE p.TenantId=3 AND p.ProjectCode='Customer_B' AND p.Version='1.0.0'
AND NOT EXISTS (SELECT 1 FROM dbo.ProjectExtensionMaster e WHERE e.ProjectId=p.Id AND e.ExtensionCode='CUSTOMER_SUMMARY');
COMMIT;

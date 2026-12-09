-- Run after Update-TR08-BusinessUI.sql. Existing sample versions only.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
UPDATE e SET ConfigurationJson=JSON_MODIFY(e.ConfigurationJson,'$.draftFields',JSON_QUERY(N'[{"key":"orderAmount","defaultValue":"10000","editable":true},{"key":"customerType","defaultValue":"Retail","editable":true},{"key":"discountAmount","defaultValue":"","editable":false},{"key":"netAmount","defaultValue":"","editable":false}]'))
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0' AND e.ExtensionCode='DISCOUNT_UI';
UPDATE e SET ConfigurationJson=JSON_MODIFY(e.ConfigurationJson,'$.invalidates',JSON_QUERY(N'["discountAmount","netAmount"]'))
FROM dbo.ProjectExtensionMaster e JOIN dbo.ProjectMaster p ON p.Id=e.ProjectId
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0' AND e.ExtensionCode IN ('CALC_DISCOUNT','CALC_CUSTOMER');
INSERT dbo.ProjectExtensionMaster(ProjectId,ExtensionCode,ExtensionType,ExposedModule,ExportName,Label,ConfigurationJson)
SELECT p.Id,v.Code,'Method','./ExtensionMethods','calculateDiscount',v.Label,v.Config
FROM dbo.ProjectMaster p CROSS JOIN (VALUES
 ('CALC_INITIAL','Initial totals',N'{"event":"onLoad","allowedUpdates":["discountAmount","netAmount"]}'),
 ('CALC_ACTION','Recalculate',N'{"event":"onClick","actionKey":"recalculateOrder","allowedUpdates":["discountAmount","netAmount"]}'),
 ('CALC_SAVED','Refresh totals',N'{"event":"afterSave","allowedUpdates":["discountAmount","netAmount"]}')
) v(Code,Label,Config)
WHERE p.TenantId=2 AND p.ProjectCode='PNG' AND p.Version='1.0.0'
AND NOT EXISTS (SELECT 1 FROM dbo.ProjectExtensionMaster x WHERE x.ProjectId=p.Id AND x.ExtensionCode=v.Code);
COMMIT;

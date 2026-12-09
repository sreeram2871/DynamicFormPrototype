SELECT TenantId,ProjectCode,Version,ContainerName,RemoteEntryPath,ContractVersion,IsActive FROM dbo.ProjectMaster ORDER BY TenantId,Version;
SELECT p.TenantId,p.ProjectCode,p.Version,e.ExtensionCode,e.ExtensionType,e.ExposedModule,e.ExportName,e.ConfigurationJson
FROM dbo.ProjectMaster p JOIN dbo.ProjectExtensionMaster e ON p.Id=e.ProjectId WHERE p.IsActive=1 AND e.IsActive=1 ORDER BY p.TenantId,e.Id;
SELECT TenantId,ApiCode,HttpMethod,TargetUrl,IsActive FROM dbo.ApiMaster WHERE ApiCode='GET_PROJECT_CONFIG' ORDER BY TenantId;

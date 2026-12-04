-- Run in DynamicFormPrototype after existing business migrations.
IF OBJECT_ID('dbo.ApiMaster', 'U') IS NULL
BEGIN
 CREATE TABLE dbo.ApiMaster (
 Id INT IDENTITY PRIMARY KEY, TenantId INT NOT NULL,
 ApiCode NVARCHAR(100) NOT NULL, HttpMethod NVARCHAR(10) NOT NULL,
 TargetUrl NVARCHAR(1000) NOT NULL, IsActive BIT NOT NULL DEFAULT 1,
 CONSTRAINT UQ_ApiMaster UNIQUE(TenantId, ApiCode, HttpMethod));
END;
INSERT dbo.ApiMaster(TenantId, ApiCode, HttpMethod, TargetUrl, IsActive)
SELECT t.TenantId, r.Code, r.Method, CONCAT('http://localhost:5196', r.Path), 1
FROM (SELECT DISTINCT TenantId FROM dbo.Categories UNION SELECT DISTINCT TenantId FROM dbo.FormRecords UNION SELECT 2) t
CROSS JOIN (VALUES
('GET_FORM_CONFIG','GET','/api/v1/form-configurations'),
('GET_CATEGORIES','GET','/api/v1/categories'),
('GET_DEPENDENT_OPTIONS','GET','/api/v1/categories/{parentCategoryId}/dependent-options'),
('GET_CONDITIONAL_FIELDS','GET','/api/v1/conditional-field-rules'),
('GET_FORM_RECORD','GET','/api/v1/form-records/current'),
('FORM_SAVE','PUT','/api/v1/form-records/current'),
('FILE_UPLOAD','POST','/api/v1/files/upload'),
('FILE_UPLOAD_RAW','POST','/api/v1/files/upload/raw'),
('FORM_SAVE_WITH_FILES','PUT','/api/v1/form-records/current/with-files'),
('FILE_VIEW','GET','/api/v1/attachments/view'),
('FILE_DOWNLOAD','GET','/api/v1/attachments/download')
) r(Code,Method,Path)
WHERE NOT EXISTS (SELECT 1 FROM dbo.ApiMaster a WHERE a.TenantId=t.TenantId AND a.ApiCode=r.Code AND a.HttpMethod=r.Method);

/*
  Sample Salesforce-inspired field visibility configuration.
  Run after the API starts once and EF Core applies the migrations.
  Change @TenantId to match web/.env VITE_TENANT_ID (defaults to 2).
*/
USE DynamicFormPrototype;
GO

DECLARE @TenantId INT = 2;

DECLARE @Fields TABLE
(
    Label NVARCHAR(450) NOT NULL,
    Title NVARCHAR(200) NOT NULL,
    Type NVARCHAR(50) NOT NULL,
    Format NVARCHAR(100) NOT NULL,
    Required BIT NOT NULL,
    DefaultValue NVARCHAR(MAX) NULL,
    DisplayOrder INT NOT NULL,
    OptionsJson NVARCHAR(MAX) NULL
);

INSERT INTO @Fields
    (Label, Title, Type, Format, Required, DefaultValue, DisplayOrder, OptionsJson)
VALUES
    (N'renewalDate', N'Renewal Date', N'date', N'yyyy-MM-dd', 0, NULL, 10, NULL),
    (N'remarks', N'Remarks', N'textarea', N'', 0, NULL, 20, NULL),
    (N'approvalRequired', N'Approval Required', N'options', N'', 1, NULL, 30, N'["Yes","No"]'),
    (N'department', N'Department', N'list', N'', 0, NULL, 40, N'["Finance","Operations","IT"]'),
    (N'escalationReason', N'Escalation Reason', N'textarea', N'', 1, NULL, 50, NULL),
    (N'managerApproval', N'Manager Approval', N'options', N'', 1, NULL, 60, N'["Pending","Approved","Rejected"]'),
    (N'financialApprovalDate', N'Financial Approval Date', N'date', N'yyyy-MM-dd', 0, NULL, 70, NULL),
    (N'operationsReference', N'Operations Reference', N'text', N'', 0, NULL, 80, NULL);

INSERT INTO dbo.DynamicFieldDefinitions
    (TenantId, Label, Title, Type, Format, Required, DefaultValue, DisplayOrder, OptionsJson)
SELECT
    @TenantId, source.Label, source.Title, source.Type, source.Format,
    source.Required, source.DefaultValue, source.DisplayOrder, source.OptionsJson
FROM @Fields source
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.DynamicFieldDefinitions existing
    WHERE existing.TenantId = @TenantId
      AND existing.Label = source.Label
);

DECLARE @Rules TABLE
(
    ParentFieldKey NVARCHAR(100) NOT NULL,
    TriggerValue NVARCHAR(200) NOT NULL,
    FieldLabel NVARCHAR(450) NOT NULL,
    DisplayOrder INT NOT NULL
);

INSERT INTO @Rules (ParentFieldKey, TriggerValue, FieldLabel, DisplayOrder)
VALUES
    (N'priority', N'Low', N'renewalDate', 1),
    (N'priority', N'Low', N'remarks', 2),
    (N'priority', N'Low', N'approvalRequired', 3),
    (N'priority', N'Medium', N'renewalDate', 1),
    (N'priority', N'Medium', N'department', 2),
    (N'priority', N'High', N'escalationReason', 1),
    (N'priority', N'High', N'approvalRequired', 2),
    (N'priority', N'High', N'managerApproval', 3),
    (N'category', N'Finance', N'financialApprovalDate', 1),
    (N'category', N'Finance', N'department', 2),
    (N'category', N'Operations', N'operationsReference', 1),
    (N'category', N'Operations', N'department', 2);

INSERT INTO dbo.DynamicFieldDependencies
    (TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId, DisplayOrder, IsActive)
SELECT
    @TenantId, rules.ParentFieldKey, rules.TriggerValue, definition.Id, rules.DisplayOrder, 1
FROM @Rules rules
INNER JOIN dbo.DynamicFieldDefinitions definition
    ON definition.TenantId = @TenantId
   AND definition.Label = rules.FieldLabel
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.DynamicFieldDependencies existing
    WHERE existing.TenantId = @TenantId
      AND existing.ParentFieldKey = rules.ParentFieldKey
      AND existing.TriggerValue = rules.TriggerValue
      AND existing.DynamicFieldDefinitionId = definition.Id
);

SELECT
    dependency.Id,
    dependency.TenantId,
    dependency.ParentFieldKey,
    dependency.TriggerValue,
    definition.Label,
    definition.Title,
    dependency.DisplayOrder,
    dependency.IsActive
FROM dbo.DynamicFieldDependencies dependency
INNER JOIN dbo.DynamicFieldDefinitions definition
    ON definition.TenantId = dependency.TenantId
   AND definition.Id = dependency.DynamicFieldDefinitionId
WHERE dependency.TenantId = @TenantId
ORDER BY dependency.ParentFieldKey, dependency.TriggerValue, dependency.DisplayOrder;
GO
/*
  Sample data for the cascading dropdown and conditional mandatory scenarios.
  Run after the API starts and applies EF Core migrations.
  Change @TenantId to match web/.env VITE_TENANT_ID (defaults to 2).
*/
USE DynamicFormPrototype;
GO

DECLARE @TenantId INT = 2;

-- Ensure the dynamic fields exist for the Student = No -> Designation -> Organization Type flow.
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
    (N'designation', N'Designation', N'list', N'', 1, NULL, 10,
     N'["Architect","Developer","Other"]'),
    (N'organizationType', N'Organization Type', N'list', N'', 0, NULL, 20,
     N'["Private Organization","Government Organization","Self Employed"]');

INSERT INTO dbo.DynamicFieldDefinitions
    (TenantId, Label, Title, Type, Format, Required, DefaultValue, DisplayOrder, OptionsJson)
SELECT @TenantId, source.Label, source.Title, source.Type, source.Format,
       source.Required, source.DefaultValue, source.DisplayOrder, source.OptionsJson
FROM @Fields source
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.DynamicFieldDefinitions existing
    WHERE existing.TenantId = @TenantId
      AND existing.Label = source.Label
);

DECLARE @Rules TABLE
(
    ParentFieldKey NVARCHAR(100) NOT NULL,
    TriggerValue NVARCHAR(200) NOT NULL,
    FieldLabel NVARCHAR(450) NOT NULL,
    DisplayOrder INT NOT NULL,
    RequiredOverride BIT NULL
);

INSERT INTO @Rules
    (ParentFieldKey, TriggerValue, FieldLabel, DisplayOrder, RequiredOverride)
VALUES
    (N'studentstatus', N'No', N'designation', 1, 1),
    (N'designation', N'Architect', N'organizationType', 1, 1),
    (N'designation', N'Other', N'organizationType', 1, 1),
    (N'designation', N'Developer', N'organizationType', 1, 0);

INSERT INTO dbo.DynamicFieldDependencies
    (TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId,
     DisplayOrder, IsActive, RequiredOverride)
SELECT @TenantId, rules.ParentFieldKey, rules.TriggerValue, definition.Id,
       rules.DisplayOrder, 1, rules.RequiredOverride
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
    dependency.ParentFieldKey,
    dependency.TriggerValue,
    definition.Label,
    definition.Title,
    COALESCE(dependency.RequiredOverride, definition.Required) AS EffectiveRequired
FROM dbo.DynamicFieldDependencies dependency
INNER JOIN dbo.DynamicFieldDefinitions definition
    ON definition.TenantId = dependency.TenantId
   AND definition.Id = dependency.DynamicFieldDefinitionId
WHERE dependency.TenantId = @TenantId
  AND dependency.IsActive = 1
ORDER BY dependency.ParentFieldKey, dependency.TriggerValue, dependency.DisplayOrder;
GO

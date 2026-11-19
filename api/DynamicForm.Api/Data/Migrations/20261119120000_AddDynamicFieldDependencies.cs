using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations;

public partial class AddDynamicFieldDependencies : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "OptionsJson",
            table: "DynamicFieldDefinitions",
            type: "nvarchar(max)",
            nullable: true);

        migrationBuilder.AddUniqueConstraint(
            name: "AK_DynamicFieldDefinitions_TenantId_Id",
            table: "DynamicFieldDefinitions",
            columns: new[] { "TenantId", "Id" });

        migrationBuilder.CreateTable(
            name: "DynamicFieldDependencies",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                TenantId = table.Column<int>(type: "int", nullable: false),
                ParentFieldKey = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                TriggerValue = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                DynamicFieldDefinitionId = table.Column<int>(type: "int", nullable: false),
                DisplayOrder = table.Column<int>(type: "int", nullable: false, defaultValue: 1),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_DynamicFieldDependencies", x => x.Id);
                table.ForeignKey(
                    name: "FK_DynamicFieldDependencies_DynamicFieldDefinitions_TenantId_DynamicFieldDefinitionId",
                    columns: x => new { x.TenantId, x.DynamicFieldDefinitionId },
                    principalTable: "DynamicFieldDefinitions",
                    principalColumns: new[] { "TenantId", "Id" },
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_DynamicFieldDependencies_TenantId_ParentFieldKey_TriggerValue_DynamicFieldDefinitionId",
            table: "DynamicFieldDependencies",
            columns: new[] { "TenantId", "ParentFieldKey", "TriggerValue", "DynamicFieldDefinitionId" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_DynamicFieldDependencies_TenantId_ParentFieldKey_TriggerValue_IsActive",
            table: "DynamicFieldDependencies",
            columns: new[] { "TenantId", "ParentFieldKey", "TriggerValue", "IsActive" });

        // Preserve the previous prototype behaviour for existing definitions: they remain
        // visible for the default Priority = Medium selection until explicit rules are configured.
        migrationBuilder.Sql(@"
            INSERT INTO [DynamicFieldDependencies]
                ([TenantId], [ParentFieldKey], [TriggerValue], [DynamicFieldDefinitionId], [DisplayOrder], [IsActive])
            SELECT
                d.[TenantId], N'priority', N'Medium', d.[Id], d.[DisplayOrder], 1
            FROM [DynamicFieldDefinitions] d
            WHERE NOT EXISTS
            (
                SELECT 1
                FROM [DynamicFieldDependencies] existing
                WHERE existing.[TenantId] = d.[TenantId]
                  AND existing.[ParentFieldKey] = N'priority'
                  AND existing.[TriggerValue] = N'Medium'
                  AND existing.[DynamicFieldDefinitionId] = d.[Id]
            );
        ");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "DynamicFieldDependencies");

        migrationBuilder.DropUniqueConstraint(
            name: "AK_DynamicFieldDefinitions_TenantId_Id",
            table: "DynamicFieldDefinitions");

        migrationBuilder.DropColumn(
            name: "OptionsJson",
            table: "DynamicFieldDefinitions");
    }
}
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SyncAppDbContextModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_FormRecords_TenantId_CategoryId",
                table: "FormRecords");

            migrationBuilder.Sql(@"
        IF NOT EXISTS
        (
            SELECT 1
            FROM sys.indexes
            WHERE name = N'IX_DynamicFieldDependencies_TenantId_DynamicFieldDefinitionId'
              AND object_id = OBJECT_ID(N'dbo.DynamicFieldDependencies')
        )
        BEGIN
            CREATE NONCLUSTERED INDEX
                [IX_DynamicFieldDependencies_TenantId_DynamicFieldDefinitionId]
            ON [dbo].[DynamicFieldDependencies]
                ([TenantId], [DynamicFieldDefinitionId]);
        END
    ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
        IF EXISTS
        (
            SELECT 1
            FROM sys.indexes
            WHERE name = N'IX_DynamicFieldDependencies_TenantId_DynamicFieldDefinitionId'
              AND object_id = OBJECT_ID(N'dbo.DynamicFieldDependencies')
        )
        BEGIN
            DROP INDEX
                [IX_DynamicFieldDependencies_TenantId_DynamicFieldDefinitionId]
            ON [dbo].[DynamicFieldDependencies];
        END
    ");

            migrationBuilder.CreateIndex(
                name: "IX_FormRecords_TenantId_CategoryId",
                table: "FormRecords",
                columns: new[] { "TenantId", "CategoryId" });
        }
    }
}

using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations;

public partial class AddGridOwnership : Migration
{
    /// <summary>
    /// Extends existing component storage with optional grid ownership and row order.
    /// Moves only the two known legacy address instances into the addresses grid
    /// without changing their identifiers or tenant relationships. Adds address type
    /// to existing JSON objects and retains all other child values. Existing
    /// unrelated standalone components remain untouched.
    /// </summary>
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "GridKey", table: "FormComponentValues",
            type: "nvarchar(100)", maxLength: 100, nullable: true);
        migrationBuilder.AddColumn<int>(
            name: "DisplayOrder", table: "FormComponentValues",
            type: "int", nullable: false, defaultValue: 0);

        migrationBuilder.Sql("""
            UPDATE dbo.FormComponentValues
            SET GridKey = N'addresses',
                DisplayOrder = CASE InstanceKey WHEN N'primaryAddress' THEN 1 ELSE 2 END,
                ValuesJson = JSON_MODIFY(ValuesJson, '$.addressType',
                    CASE InstanceKey WHEN N'primaryAddress' THEN N'Primary' ELSE N'Shipping' END)
            WHERE GridKey IS NULL
              AND ComponentKey COLLATE Latin1_General_100_BIN2 = N'address'
              AND InstanceKey COLLATE Latin1_General_100_BIN2 IN (N'primaryAddress', N'shippingAddress');
            """);

        migrationBuilder.CreateIndex(
            name: "IX_FormComponentValues_TenantId_FormRecordId_GridKey_DisplayOrder",
            table: "FormComponentValues",
            columns: new[] { "TenantId", "FormRecordId", "GridKey", "DisplayOrder" });
    }

    /// <summary>
    /// Reverses the grid schema only when all grid rows still correspond to the
    /// original standalone address instances. Refuses rollback if additional grid
    /// records exist, preventing silent loss of their ownership information.
    /// Restores the original address JSON shape and removes the grid lookup index
    /// and columns without deleting component records.
    /// </summary>
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            IF EXISTS (
                SELECT 1 FROM dbo.FormComponentValues
                WHERE GridKey IS NOT NULL AND NOT (
                    GridKey COLLATE Latin1_General_100_BIN2 = N'addresses'
                    AND ComponentKey COLLATE Latin1_General_100_BIN2 = N'address'
                    AND InstanceKey COLLATE Latin1_General_100_BIN2 IN (N'primaryAddress', N'shippingAddress')
                )
            )
                THROW 51000, 'Grid records exist; back up and explicitly reconcile them before rollback.', 1;

            IF EXISTS (
                SELECT 1 FROM dbo.FormComponentValues
                WHERE GridKey = N'addresses' AND
                    ISNULL(JSON_VALUE(ValuesJson, '$.addressType'), N'') <>
                    CASE InstanceKey WHEN N'primaryAddress' THEN N'Primary' ELSE N'Shipping' END
            )
                THROW 51001, 'Address types have changed; reconcile them before rollback.', 1;

            UPDATE dbo.FormComponentValues
            SET ValuesJson = JSON_MODIFY(ValuesJson, '$.addressType', NULL)
            WHERE GridKey COLLATE Latin1_General_100_BIN2 = N'addresses'
              AND ComponentKey COLLATE Latin1_General_100_BIN2 = N'address'
              AND InstanceKey COLLATE Latin1_General_100_BIN2 IN (N'primaryAddress', N'shippingAddress');
            """);
        migrationBuilder.DropIndex(
            name: "IX_FormComponentValues_TenantId_FormRecordId_GridKey_DisplayOrder",
            table: "FormComponentValues");
        migrationBuilder.DropColumn(name: "GridKey", table: "FormComponentValues");
        migrationBuilder.DropColumn(name: "DisplayOrder", table: "FormComponentValues");
    }
}

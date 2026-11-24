using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations;

public partial class AddFormComponentValues : Migration
{
    /// <summary>
    /// Adds generic component persistence to the existing form record schema without
    /// changing stored base or conditional values. Establishes tenant-consistent
    /// ownership, restricts component and instance identifiers to bounded strings,
    /// prevents duplicate instances for the same form, and checks that serialized
    /// values contain valid JSON. Existing records require no component backfill.
    /// </summary>
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddUniqueConstraint("AK_FormRecords_TenantId_Id", "FormRecords", new[] { "TenantId", "Id" });
        migrationBuilder.CreateTable(
            name: "FormComponentValues",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
                TenantId = table.Column<int>(type: "int", nullable: false),
                FormRecordId = table.Column<int>(type: "int", nullable: false),
                ComponentKey = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                InstanceKey = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                ValuesJson = table.Column<string>(type: "nvarchar(max)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_FormComponentValues", x => x.Id);
                table.ForeignKey("FK_FormComponentValues_FormRecords_TenantId_FormRecordId",
                    x => new { x.TenantId, x.FormRecordId }, "FormRecords",
                    principalColumns: new[] { "TenantId", "Id" }, onDelete: ReferentialAction.Cascade);
                table.CheckConstraint("CK_FormComponentValues_ValuesJson", "ISJSON([ValuesJson]) = 1");
            });
        migrationBuilder.CreateIndex("IX_FormComponentValues_TenantId_FormRecordId_InstanceKey",
            "FormComponentValues", new[] { "TenantId", "FormRecordId", "InstanceKey" }, unique: true);
    }

    /// <summary>
    /// Reverses the component persistence schema by dropping the dependent table
    /// before removing its alternate principal key from the existing record table.
    /// Leaves other tables, relationships and historical migration entries untouched.
    /// This rollback removes saved component values and should only be used
    /// intentionally after backing up any component data that must be retained.
    /// </summary>
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable("FormComponentValues");
        migrationBuilder.DropUniqueConstraint("AK_FormRecords_TenantId_Id", "FormRecords");
    }
}

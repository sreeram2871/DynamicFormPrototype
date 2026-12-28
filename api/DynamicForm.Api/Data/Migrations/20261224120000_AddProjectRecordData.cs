using DynamicForm.Api.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace DynamicForm.Api.Data.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261224120000_AddProjectRecordData")]
public partial class AddProjectRecordData : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(name: "ProjectRecordData", columns: table => new
        {
            Id = table.Column<int>(type: "int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            TenantId = table.Column<int>(type: "int", nullable: false),
            FormRecordId = table.Column<int>(type: "int", nullable: false),
            ProjectCode = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
            ValuesJson = table.Column<string>(type: "nvarchar(max)", nullable: false)
        }, constraints: table =>
        {
            table.PrimaryKey("PK_ProjectRecordData", x => x.Id);
            table.ForeignKey("FK_ProjectRecordData_FormRecords_TenantId_FormRecordId",
                x => new { x.TenantId, x.FormRecordId }, "FormRecords",
                principalColumns: new[] { "TenantId", "Id" }, onDelete: ReferentialAction.Cascade);
            table.CheckConstraint("CK_ProjectRecordData_ValuesJson", "ISJSON([ValuesJson]) = 1");
        });
        migrationBuilder.CreateIndex(name: "IX_ProjectRecordData_TenantId_FormRecordId_ProjectCode",
            table: "ProjectRecordData", columns: new[] { "TenantId", "FormRecordId", "ProjectCode" }, unique: true);
    }
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("ProjectRecordData");
}

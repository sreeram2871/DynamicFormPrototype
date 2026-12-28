using DynamicForm.Api.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace DynamicForm.Api.Data.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261224130000_AddFormSaveSubmissions")]
public partial class AddFormSaveSubmissions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(name: "FormSaveSubmissions", columns: table => new
        {
            TenantId = table.Column<int>(type: "int", nullable: false),
            SubmissionId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
            RequestHash = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
            ResponseJson = table.Column<string>(type: "nvarchar(max)", nullable: false)
        }, constraints: table => table.PrimaryKey("PK_FormSaveSubmissions", x => new { x.TenantId, x.SubmissionId }));
    }
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("FormSaveSubmissions");
}

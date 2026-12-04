using Microsoft.EntityFrameworkCore.Migrations;
namespace DynamicForm.Api.Data.Migrations;
public partial class AddFormAttachments : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable("FormAttachments", table => new
        {
            Id = table.Column<int>(type: "int", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            TenantId = table.Column<int>(type: "int", nullable: false),
            FormRecordId = table.Column<int>(type: "int", nullable: false),
            OriginalFileName = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
            RelativePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
            ContentType = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
            FileSizeBytes = table.Column<long>(type: "bigint", nullable: false),
            Sha256 = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
            CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
        }, constraints: table =>
        {
            table.PrimaryKey("PK_FormAttachments", x => x.Id);
            table.ForeignKey("FK_FormAttachments_FormRecords_TenantId_FormRecordId",
                x => new { x.TenantId, x.FormRecordId }, "FormRecords",
                principalColumns: new[] { "TenantId", "Id" }, onDelete: ReferentialAction.Cascade);
        });
        migrationBuilder.CreateIndex("IX_FormAttachments_TenantId_FormRecordId", "FormAttachments", new[] { "TenantId", "FormRecordId" });
    }
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable("FormAttachments");
}

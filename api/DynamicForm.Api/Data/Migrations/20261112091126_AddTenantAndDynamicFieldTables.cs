using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTenantAndDynamicFieldTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Existing single record becomes tenant 1's record (approved default).
            migrationBuilder.AddColumn<int>(
                name: "TenantId",
                table: "FormRecords",
                type: "int",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.CreateTable(
                name: "DynamicFieldDefinitions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TenantId = table.Column<int>(type: "int", nullable: false),
                    Label = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Type = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Format = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Required = table.Column<bool>(type: "bit", nullable: false),
                    DefaultValue = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    DisplayOrder = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DynamicFieldDefinitions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DynamicFieldValues",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    FormRecordId = table.Column<int>(type: "int", nullable: false),
                    DynamicFieldDefinitionId = table.Column<int>(type: "int", nullable: false),
                    TenantId = table.Column<int>(type: "int", nullable: false),
                    Value = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DynamicFieldValues", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DynamicFieldValues_DynamicFieldDefinitions_DynamicFieldDefinitionId",
                        column: x => x.DynamicFieldDefinitionId,
                        principalTable: "DynamicFieldDefinitions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DynamicFieldValues_FormRecords_FormRecordId",
                        column: x => x.FormRecordId,
                        principalTable: "FormRecords",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_FormRecords_TenantId",
                table: "FormRecords",
                column: "TenantId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DynamicFieldDefinitions_TenantId_Label",
                table: "DynamicFieldDefinitions",
                columns: new[] { "TenantId", "Label" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DynamicFieldValues_DynamicFieldDefinitionId",
                table: "DynamicFieldValues",
                column: "DynamicFieldDefinitionId");

            migrationBuilder.CreateIndex(
                name: "IX_DynamicFieldValues_FormRecordId_DynamicFieldDefinitionId",
                table: "DynamicFieldValues",
                columns: new[] { "FormRecordId", "DynamicFieldDefinitionId" },
                unique: true);

            // --- Data migration (runs before the source columns are dropped, so nothing is lost) ---

            // Seed tenant 1's dynamic field definitions - mirrors the two fields that used to be
            // global in form-config.json's "dynamicFields" section.
            migrationBuilder.Sql(@"
                INSERT INTO [DynamicFieldDefinitions] ([TenantId], [Label], [Title], [Type], [Format], [Required], [DefaultValue], [DisplayOrder])
                VALUES
                    (1, N'expiryDate', N'Expiry date', N'Calander', N'yyyy-mm-dd', 0, NULL, 0),
                    (1, N'expiryTime', N'Expiry time (UTC)', N'input', N'hh-mm-ss', 0, NULL, 1);
            ");

            // Copy any existing ExpiryDate value into a DynamicFieldValue row (format matches the
            // API's "yyyy-mm-dd" contract: CONVERT style 23).
            migrationBuilder.Sql(@"
                INSERT INTO [DynamicFieldValues] ([FormRecordId], [DynamicFieldDefinitionId], [TenantId], [Value])
                SELECT fr.[Id], d.[Id], fr.[TenantId], CONVERT(nvarchar(10), fr.[ExpiryDate], 23)
                FROM [FormRecords] fr
                JOIN [DynamicFieldDefinitions] d ON d.[Label] = N'expiryDate' AND d.[TenantId] = fr.[TenantId]
                WHERE fr.[ExpiryDate] IS NOT NULL;
            ");

            // Copy any existing ExpiryTimeUtc value (format matches the API's "hh-mm-ss" contract:
            // CONVERT style 108, HH:mm:ss, seconds preserved; still UTC, no conversion applied).
            migrationBuilder.Sql(@"
                INSERT INTO [DynamicFieldValues] ([FormRecordId], [DynamicFieldDefinitionId], [TenantId], [Value])
                SELECT fr.[Id], d.[Id], fr.[TenantId], CONVERT(nvarchar(8), fr.[ExpiryTimeUtc], 108)
                FROM [FormRecords] fr
                JOIN [DynamicFieldDefinitions] d ON d.[Label] = N'expiryTime' AND d.[TenantId] = fr.[TenantId]
                WHERE fr.[ExpiryTimeUtc] IS NOT NULL;
            ");

            // Only now is it safe to remove the old columns - their data has already been copied above.
            migrationBuilder.DropColumn(
                name: "ExpiryDate",
                table: "FormRecords");

            migrationBuilder.DropColumn(
                name: "ExpiryTimeUtc",
                table: "FormRecords");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DynamicFieldValues");

            migrationBuilder.DropTable(
                name: "DynamicFieldDefinitions");

            migrationBuilder.DropIndex(
                name: "IX_FormRecords_TenantId",
                table: "FormRecords");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "FormRecords");

            migrationBuilder.AddColumn<DateOnly>(
                name: "ExpiryDate",
                table: "FormRecords",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<TimeOnly>(
                name: "ExpiryTimeUtc",
                table: "FormRecords",
                type: "time",
                nullable: true);
        }
    }
}

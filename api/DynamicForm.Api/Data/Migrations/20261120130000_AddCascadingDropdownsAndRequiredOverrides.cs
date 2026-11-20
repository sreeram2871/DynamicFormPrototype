using DynamicForm.Api.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DynamicForm.Api.Data.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261120130000_AddCascadingDropdownsAndRequiredOverrides")]
public partial class AddCascadingDropdownsAndRequiredOverrides : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Categories",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                TenantId = table.Column<int>(type: "int", nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Categories", x => x.Id);
                table.UniqueConstraint("AK_Categories_TenantId_Id", x => new { x.TenantId, x.Id });
            });

        migrationBuilder.AddColumn<int>(
            name: "CategoryId",
            table: "FormRecords",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "CategoryDependentOptionId",
            table: "FormRecords",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "StudentStatus",
            table: "FormRecords",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "Yes");

        migrationBuilder.CreateTable(
            name: "CategoryDependentOptions",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                TenantId = table.Column<int>(type: "int", nullable: false),
                ParentCategoryId = table.Column<int>(type: "int", nullable: false),
                OptionValue = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                OptionLabel = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                DisplayOrder = table.Column<int>(type: "int", nullable: false),
                IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CategoryDependentOptions", x => x.Id);
                table.UniqueConstraint(
                    "AK_CategoryDependentOptions_Tenant_Parent_Id",
                    x => new { x.TenantId, x.ParentCategoryId, x.Id });
                table.ForeignKey(
                    name: "FK_CategoryDependentOptions_Categories_TenantId_ParentCategoryId",
                    columns: x => new { x.TenantId, x.ParentCategoryId },
                    principalTable: "Categories",
                    principalColumns: new[] { "TenantId", "Id" },
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.AddColumn<bool>(
            name: "RequiredOverride",
            table: "DynamicFieldDependencies",
            type: "bit",
            nullable: true);

        // Seed tenant-specific category master rows for standard sample values and any
        // existing Category text so current records can be linked without losing their label.
        migrationBuilder.Sql(@"
            INSERT INTO [Categories] ([TenantId], [Name], [IsActive])
            SELECT tenants.[TenantId], names.[Name], 1
            FROM
            (
                SELECT [TenantId] FROM [FormRecords]
                UNION
                SELECT [TenantId] FROM [DynamicFieldDefinitions]
            ) tenants
            CROSS JOIN (VALUES
                (N'General'), (N'Finance'), (N'Operations'), (N'Operation'), (N'Administration')
            ) names([Name])
            WHERE NOT EXISTS
            (
                SELECT 1 FROM [Categories] existing
                WHERE existing.[TenantId] = tenants.[TenantId]
                  AND existing.[Name] = names.[Name]
            );

            INSERT INTO [Categories] ([TenantId], [Name], [IsActive])
            SELECT DISTINCT record.[TenantId], record.[Category], 1
            FROM [FormRecords] record
            WHERE NULLIF(LTRIM(RTRIM(record.[Category])), N'') IS NOT NULL
              AND NOT EXISTS
              (
                  SELECT 1 FROM [Categories] existing
                  WHERE existing.[TenantId] = record.[TenantId]
                    AND existing.[Name] = record.[Category]
              );

            UPDATE records
            SET records.[CategoryId] = categories.[Id]
            FROM [FormRecords] records
            INNER JOIN [Categories] categories
                ON categories.[TenantId] = records.[TenantId]
               AND categories.[Name] = records.[Category];

            INSERT INTO [CategoryDependentOptions]
                ([TenantId], [ParentCategoryId], [OptionValue], [OptionLabel], [DisplayOrder], [IsActive])
            SELECT categories.[TenantId], categories.[Id], options.[OptionValue],
                   options.[OptionLabel], options.[DisplayOrder], 1
            FROM [Categories] categories
            INNER JOIN (VALUES
                (N'Operation', N'PROD', N'Production', 1),
                (N'Operations', N'PROD', N'Production', 1),
                (N'Operation', N'QC', N'Quality Control', 2),
                (N'Operations', N'QC', N'Quality Control', 2),
                (N'Operation', N'MAINT', N'Maintenance', 3),
                (N'Operations', N'MAINT', N'Maintenance', 3),
                (N'Finance', N'ACCOUNTS', N'Accounts', 1),
                (N'Finance', N'BUDGET', N'Budgeting', 2),
                (N'Administration', N'HR', N'Human Resources', 1)
            ) options([CategoryName], [OptionValue], [OptionLabel], [DisplayOrder])
                ON categories.[Name] = options.[CategoryName]
            WHERE NOT EXISTS
            (
                SELECT 1 FROM [CategoryDependentOptions] existing
                WHERE existing.[TenantId] = categories.[TenantId]
                  AND existing.[ParentCategoryId] = categories.[Id]
                  AND existing.[OptionValue] = options.[OptionValue]
            );
        ");

        migrationBuilder.CreateIndex(
            name: "IX_Categories_TenantId_Name",
            table: "Categories",
            columns: new[] { "TenantId", "Name" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_CategoryDependentOptions_TenantId_ParentCategoryId_OptionValue",
            table: "CategoryDependentOptions",
            columns: new[] { "TenantId", "ParentCategoryId", "OptionValue" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_CategoryDependentOptions_TenantId_ParentCategoryId_IsActive_DisplayOrder",
            table: "CategoryDependentOptions",
            columns: new[] { "TenantId", "ParentCategoryId", "IsActive", "DisplayOrder" });

        migrationBuilder.CreateIndex(
            name: "IX_FormRecords_TenantId_CategoryId",
            table: "FormRecords",
            columns: new[] { "TenantId", "CategoryId" });

        migrationBuilder.CreateIndex(
            name: "IX_FormRecords_TenantId_CategoryId_CategoryDependentOptionId",
            table: "FormRecords",
            columns: new[] { "TenantId", "CategoryId", "CategoryDependentOptionId" });

        migrationBuilder.AddForeignKey(
            name: "FK_FormRecords_Categories_TenantId_CategoryId",
            table: "FormRecords",
            columns: new[] { "TenantId", "CategoryId" },
            principalTable: "Categories",
            principalColumns: new[] { "TenantId", "Id" },
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_FormRecords_CategoryDependentOptions_TenantId_CategoryId_CategoryDependentOptionId",
            table: "FormRecords",
            columns: new[] { "TenantId", "CategoryId", "CategoryDependentOptionId" },
            principalTable: "CategoryDependentOptions",
            principalColumns: new[] { "TenantId", "ParentCategoryId", "Id" },
            onDelete: ReferentialAction.Restrict);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_FormRecords_CategoryDependentOptions_TenantId_CategoryId_CategoryDependentOptionId",
            table: "FormRecords");
        migrationBuilder.DropForeignKey(
            name: "FK_FormRecords_Categories_TenantId_CategoryId",
            table: "FormRecords");

        migrationBuilder.DropTable(name: "CategoryDependentOptions");
        migrationBuilder.DropTable(name: "Categories");

        migrationBuilder.DropIndex(
            name: "IX_FormRecords_TenantId_CategoryId",
            table: "FormRecords");
        migrationBuilder.DropIndex(
            name: "IX_FormRecords_TenantId_CategoryId_CategoryDependentOptionId",
            table: "FormRecords");

        migrationBuilder.DropColumn(name: "CategoryId", table: "FormRecords");
        migrationBuilder.DropColumn(name: "CategoryDependentOptionId", table: "FormRecords");
        migrationBuilder.DropColumn(name: "StudentStatus", table: "FormRecords");
        migrationBuilder.DropColumn(name: "RequiredOverride", table: "DynamicFieldDependencies");
    }
}

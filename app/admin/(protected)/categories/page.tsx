import type { Metadata } from "next";
import CategoryManager from "@/components/admin/CategoryManager";
import { PageHeader } from "@/components/admin/ui";
import { can, requireAdminPage } from "@/lib/auth/guard";
import { listCategories } from "@/services/categories";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const session = await requireAdminPage(["categories.manage", "content.view"]);
  const categories = await listCategories();
  return (
    <>
      <PageHeader title="Course categories" description="Topics used to group programmes and filter the catalogue. A category in use cannot be deleted — hide it instead." />
      <CategoryManager categories={categories} canManage={can(session, "categories.manage")} />
    </>
  );
}

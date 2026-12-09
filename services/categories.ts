import "server-only";
import { conflict, notFound } from "@/lib/api";
import { isDuplicateKeyError, query, queryOne, run } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import type { CategoryInput } from "@/lib/validation/admin";

export interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  course_count: number;
}

export async function listCategories(): Promise<CategoryRow[]> {
  return query<CategoryRow>(
    `SELECT cat.*, (SELECT COUNT(*) FROM courses c WHERE c.category_id = cat.id) AS course_count
       FROM course_categories cat ORDER BY cat.sort_order, cat.name`
  );
}

export async function createCategory(input: CategoryInput, session: AdminSession): Promise<number> {
  try {
    const res = await run(
      "INSERT INTO course_categories (slug, name, description, sort_order, is_active, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [input.slug, input.name, input.description, input.sortOrder, input.isActive ? 1 : 0, session.user.id, session.user.id]
    );
    await logActivity(session.user.id, "category.create", `Created category “${input.name}”`, { entityType: "category", entityId: res.insertId });
    return res.insertId;
  } catch (err) {
    if (isDuplicateKeyError(err)) throw conflict("A category with that slug already exists");
    throw err;
  }
}

export async function updateCategory(id: number, input: CategoryInput, session: AdminSession) {
  const existing = await queryOne("SELECT id FROM course_categories WHERE id = ?", [id]);
  if (!existing) throw notFound();
  try {
    await run(
      "UPDATE course_categories SET slug = ?, name = ?, description = ?, sort_order = ?, is_active = ?, updated_by = ? WHERE id = ?",
      [input.slug, input.name, input.description, input.sortOrder, input.isActive ? 1 : 0, session.user.id, id]
    );
  } catch (err) {
    if (isDuplicateKeyError(err)) throw conflict("A category with that slug already exists");
    throw err;
  }
  await logActivity(session.user.id, "category.update", `Updated category “${input.name}”`, { entityType: "category", entityId: id });
}

export async function deleteCategory(id: number, session: AdminSession) {
  const row = await queryOne<{ name: string; n: number }>(
    "SELECT name, (SELECT COUNT(*) FROM courses WHERE category_id = ?) AS n FROM course_categories WHERE id = ?",
    [id, id]
  );
  if (!row) throw notFound();
  if (Number(row.n) > 0) throw conflict("This category still has courses. Move them or deactivate the category instead.");
  await run("DELETE FROM course_categories WHERE id = ?", [id]);
  await logActivity(session.user.id, "category.delete", `Deleted category “${row.name}”`, { entityType: "category", entityId: id });
}

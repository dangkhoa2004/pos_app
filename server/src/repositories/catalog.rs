use super::repository;
use crate::error::{AppError, AppResult};
use crate::models::{
    Category, CategoryInput, ListResponse, Product, ProductInput, ProductQuery, StockInput,
    StockMovement, StockQuery,
};
use sqlx::{MySql, QueryBuilder};

repository!(
    /// `categories`
    CategoryRepository
);

const CATEGORY_SELECT: &str = "SELECT c.id, COALESCE(c.name, '') AS name, \
    COALESCE(c.description, '') AS description, \
    (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count, \
    c.created_at, c.updated_at FROM categories c";

impl CategoryRepository {
    pub async fn list(&self) -> AppResult<Vec<Category>> {
        let sql = format!("{CATEGORY_SELECT} ORDER BY c.name");
        Ok(sqlx::query_as(&sql).fetch_all(&self.pool).await?)
    }

    pub async fn find(&self, id: i32) -> AppResult<Category> {
        let sql = format!("{CATEGORY_SELECT} WHERE c.id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("danh mục"))
    }

    pub async fn create(&self, input: &CategoryInput) -> AppResult<i32> {
        let r = sqlx::query("INSERT INTO categories (name, description) VALUES (?, ?)")
            .bind(&input.name)
            .bind(&input.description)
            .execute(&self.pool)
            .await?;
        Ok(r.last_insert_id() as i32)
    }

    pub async fn update(&self, id: i32, input: &CategoryInput) -> AppResult<()> {
        let r = sqlx::query("UPDATE categories SET name = ?, description = ? WHERE id = ?")
            .bind(&input.name)
            .bind(&input.description)
            .bind(id)
            .execute(&self.pool)
            .await?;
        if r.rows_affected() == 0 {
            self.find(id).await?;
        }
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM categories WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}

repository!(
    /// `products`
    ProductRepository
);

const PRODUCT_SELECT: &str = "SELECT p.id, p.barcode, COALESCE(p.name, '') AS name, \
    COALESCE(p.price, 0) AS price, COALESCE(p.quantity, 0) AS quantity, p.image_path, \
    p.category_id, c.name AS category_name, p.created_at, COALESCE(p.version, 1) AS version \
    FROM products p LEFT JOIN categories c ON c.id = p.category_id";

impl ProductRepository {
    fn filters<'a>(
        qb: &mut QueryBuilder<'a, MySql>,
        query: &'a ProductQuery,
        search: &'a Option<String>,
    ) {
        qb.push(" WHERE 1 = 1");
        if let Some(s) = search {
            qb.push(" AND (p.name LIKE ")
                .push_bind(s)
                .push(" OR p.barcode LIKE ")
                .push_bind(s)
                .push(")");
        }
        if let Some(c) = query.category_id {
            qb.push(" AND p.category_id = ").push_bind(c);
        }
        if let Some(m) = query.max_quantity {
            qb.push(" AND COALESCE(p.quantity, 0) <= ").push_bind(m);
        }
    }

    pub async fn list(&self, query: &ProductQuery) -> AppResult<ListResponse<Product>> {
        let paging = crate::models::ListQuery {
            q: query.q.clone(),
            page: query.page,
            page_size: query.page_size,
        };
        let search = paging.search();

        let mut count = QueryBuilder::<MySql>::new(
            "SELECT COUNT(*) FROM products p LEFT JOIN categories c ON c.id = p.category_id",
        );
        Self::filters(&mut count, query, &search);
        let total: i64 = count.build_query_scalar().fetch_one(&self.pool).await?;

        let mut qb = QueryBuilder::<MySql>::new(PRODUCT_SELECT);
        Self::filters(&mut qb, query, &search);
        qb.push(" ORDER BY p.name LIMIT ")
            .push_bind(paging.limit())
            .push(" OFFSET ")
            .push_bind(paging.offset());
        let items = qb.build_query_as().fetch_all(&self.pool).await?;
        Ok(ListResponse::new(items, total))
    }

    pub async fn find(&self, id: i32) -> AppResult<Product> {
        let sql = format!("{PRODUCT_SELECT} WHERE p.id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("sản phẩm"))
    }

    pub async fn find_by_barcode(&self, barcode: &str) -> AppResult<Product> {
        let sql = format!("{PRODUCT_SELECT} WHERE p.barcode = ?");
        sqlx::query_as(&sql)
            .bind(barcode)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("sản phẩm có mã vạch này"))
    }

    pub async fn find_many(&self, ids: &[i32]) -> AppResult<Vec<Product>> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let mut qb = QueryBuilder::<MySql>::new(PRODUCT_SELECT);
        qb.push(" WHERE p.id IN (");
        let mut list = qb.separated(", ");
        for id in ids {
            list.push_bind(id);
        }
        qb.push(")");
        Ok(qb.build_query_as().fetch_all(&self.pool).await?)
    }

    pub async fn create(&self, input: &ProductInput) -> AppResult<i32> {
        let r = sqlx::query(
            "INSERT INTO products (barcode, name, price, quantity, image_path, category_id, version) \
             VALUES (?, ?, ?, ?, ?, ?, 1)",
        )
        .bind(&input.barcode)
        .bind(&input.name)
        .bind(input.price)
        .bind(input.quantity)
        .bind(&input.image_path)
        .bind(input.category_id)
        .execute(&self.pool)
        .await?;
        Ok(r.last_insert_id() as i32)
    }

    /// Optimistic update: only succeeds if the row still has the version the client edited.
    pub async fn update(&self, id: i32, input: &ProductInput, version: i32) -> AppResult<()> {
        let r = sqlx::query(
            "UPDATE products SET barcode = ?, name = ?, price = ?, quantity = ?, image_path = ?, \
             category_id = ?, version = COALESCE(version, 1) + 1 \
             WHERE id = ? AND COALESCE(version, 1) = ?",
        )
        .bind(&input.barcode)
        .bind(&input.name)
        .bind(input.price)
        .bind(input.quantity)
        .bind(&input.image_path)
        .bind(input.category_id)
        .bind(id)
        .bind(version)
        .execute(&self.pool)
        .await?;
        if r.rows_affected() == 0 {
            self.find(id).await?;
            return Err(AppError::Conflict(
                "Sản phẩm vừa được người khác sửa. Hãy tải lại rồi thử lại.".into(),
            ));
        }
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM products WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}

repository!(
    /// `stock_in` and `stock_out`
    StockRepository
);

impl StockRepository {
    /// Pushes `stock_in` and/or `stock_out` rows as one derived table named `m`.
    fn push_movements<'a>(
        qb: &mut QueryBuilder<'a, MySql>,
        query: &'a StockQuery,
    ) -> AppResult<()> {
        let kind = query.kind.as_deref();
        let mut first = true;
        qb.push("(");
        for (k, table) in [("in", "stock_in"), ("out", "stock_out")] {
            if kind.is_some_and(|wanted| wanted != k) {
                continue;
            }
            if !first {
                qb.push(" UNION ALL ");
            }
            first = false;
            qb.push(format!(
                "SELECT s.id, CAST('{k}' AS CHAR) AS kind, s.product_id, p.name AS product_name, \
                 COALESCE(s.quantity, 0) AS quantity, s.note, s.created_at \
                 FROM {table} s LEFT JOIN products p ON p.id = s.product_id"
            ));
            if let Some(pid) = query.product_id {
                qb.push(" WHERE s.product_id = ").push_bind(pid);
            }
        }
        if first {
            return Err(AppError::bad_request("kind phải là 'in' hoặc 'out'"));
        }
        qb.push(") m");
        Ok(())
    }

    pub async fn list(&self, query: &StockQuery) -> AppResult<ListResponse<StockMovement>> {
        let page = crate::models::ListQuery {
            q: None,
            page: query.page,
            page_size: query.page_size,
        };
        let mut count = QueryBuilder::<MySql>::new("SELECT COUNT(*) FROM ");
        Self::push_movements(&mut count, query)?;
        let total: i64 = count.build_query_scalar().fetch_one(&self.pool).await?;

        let mut qb = QueryBuilder::<MySql>::new("SELECT * FROM ");
        Self::push_movements(&mut qb, query)?;
        qb.push(" ORDER BY m.created_at DESC, m.id DESC LIMIT ")
            .push_bind(page.limit())
            .push(" OFFSET ")
            .push_bind(page.offset());
        let items = qb.build_query_as().fetch_all(&self.pool).await?;
        Ok(ListResponse::new(items, total))
    }

    /// Records a movement and changes the product quantity in one transaction.
    /// Stock out fails without changing anything when there is not enough stock.
    pub async fn record(&self, kind: &str, input: &StockInput) -> AppResult<i32> {
        let mut tx = self.pool.begin().await?;
        let change = if kind == "in" { "+" } else { "-" };
        let guard = if kind == "in" {
            ""
        } else {
            " AND COALESCE(quantity, 0) >= ?"
        };
        let sql = format!(
            "UPDATE products SET quantity = COALESCE(quantity, 0) {change} ?, \
             version = COALESCE(version, 1) + 1 WHERE id = ?{guard}"
        );
        let mut update = sqlx::query(&sql)
            .bind(input.quantity)
            .bind(input.product_id);
        if kind != "in" {
            update = update.bind(input.quantity);
        }
        if update.execute(&mut *tx).await?.rows_affected() == 0 {
            let exists: Option<i32> = sqlx::query_scalar("SELECT id FROM products WHERE id = ?")
                .bind(input.product_id)
                .fetch_optional(&mut *tx)
                .await?;
            return Err(match exists {
                None => AppError::not_found("sản phẩm"),
                Some(_) => AppError::bad_request("Không đủ hàng trong kho để xuất"),
            });
        }
        let table = if kind == "in" {
            "stock_in"
        } else {
            "stock_out"
        };
        let r = sqlx::query(&format!(
            "INSERT INTO {table} (product_id, quantity, note) VALUES (?, ?, ?)"
        ))
        .bind(input.product_id)
        .bind(input.quantity)
        .bind(&input.note)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(r.last_insert_id() as i32)
    }
}

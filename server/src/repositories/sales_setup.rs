use super::repository;
use crate::error::{AppError, AppResult};
use crate::models::{DiningTable, DiningTableInput, Discount, DiscountInput};

repository!(
    /// `tables`
    DiningTableRepository
);

const TABLE_SELECT: &str = "SELECT id, COALESCE(name, '') AS name, \
    CAST(COALESCE(status, 'available') AS CHAR) AS status, created_at, updated_at FROM tables";

impl DiningTableRepository {
    pub async fn list(&self) -> AppResult<Vec<DiningTable>> {
        let sql = format!("{TABLE_SELECT} ORDER BY id");
        Ok(sqlx::query_as(&sql).fetch_all(&self.pool).await?)
    }

    pub async fn find(&self, id: i32) -> AppResult<DiningTable> {
        let sql = format!("{TABLE_SELECT} WHERE id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("bàn"))
    }

    pub async fn create(&self, input: &DiningTableInput) -> AppResult<i32> {
        let r = sqlx::query("INSERT INTO tables (name, status) VALUES (?, ?)")
            .bind(&input.name)
            .bind(&input.status)
            .execute(&self.pool)
            .await?;
        Ok(r.last_insert_id() as i32)
    }

    pub async fn update(&self, id: i32, input: &DiningTableInput) -> AppResult<()> {
        sqlx::query("UPDATE tables SET name = ?, status = ? WHERE id = ?")
            .bind(&input.name)
            .bind(&input.status)
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn set_status(&self, id: i32, status: &str) -> AppResult<()> {
        sqlx::query("UPDATE tables SET status = ? WHERE id = ?")
            .bind(status)
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM tables WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}

repository!(
    /// `discounts`
    DiscountRepository
);

const DISCOUNT_SELECT: &str = "SELECT id, COALESCE(code, '') AS code, description, \
    CAST(COALESCE(discount_type, 'amount') AS CHAR) AS discount_type, COALESCE(value, 0) AS value, \
    start_date, end_date, COALESCE(active, 0) <> 0 AS active FROM discounts";

impl DiscountRepository {
    pub async fn list(&self) -> AppResult<Vec<Discount>> {
        let sql = format!("{DISCOUNT_SELECT} ORDER BY id DESC");
        Ok(sqlx::query_as(&sql).fetch_all(&self.pool).await?)
    }

    pub async fn find(&self, id: i32) -> AppResult<Discount> {
        let sql = format!("{DISCOUNT_SELECT} WHERE id = ?");
        sqlx::query_as(&sql)
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or_else(|| AppError::not_found("khuyến mãi"))
    }

    pub async fn find_by_code(&self, code: &str) -> AppResult<Option<Discount>> {
        let sql =
            format!("{DISCOUNT_SELECT} WHERE UPPER(code) = UPPER(?) ORDER BY id DESC LIMIT 1");
        Ok(sqlx::query_as(&sql)
            .bind(code)
            .fetch_optional(&self.pool)
            .await?)
    }

    pub async fn create(&self, input: &DiscountInput) -> AppResult<i32> {
        let r = sqlx::query(
            "INSERT INTO discounts (code, description, discount_type, value, start_date, end_date, active) \
             VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&input.code)
        .bind(&input.description)
        .bind(&input.discount_type)
        .bind(input.value)
        .bind(input.start_date)
        .bind(input.end_date)
        .bind(input.active)
        .execute(&self.pool)
        .await?;
        Ok(r.last_insert_id() as i32)
    }

    pub async fn update(&self, id: i32, input: &DiscountInput) -> AppResult<()> {
        sqlx::query(
            "UPDATE discounts SET code = ?, description = ?, discount_type = ?, value = ?, \
             start_date = ?, end_date = ?, active = ? WHERE id = ?",
        )
        .bind(&input.code)
        .bind(&input.description)
        .bind(&input.discount_type)
        .bind(input.value)
        .bind(input.start_date)
        .bind(input.end_date)
        .bind(input.active)
        .bind(id)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    pub async fn delete(&self, id: i32) -> AppResult<()> {
        sqlx::query("DELETE FROM discounts WHERE id = ?")
            .bind(id)
            .execute(&self.pool)
            .await?;
        Ok(())
    }
}
